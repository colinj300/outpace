import { profile as lbProfile, playerOnMap, playerHistory, MAPS, mapName } from "../_lib/nohesi.js";
import { recentRuns, profileRow, stats, bestCurve } from "../_lib/db.js";
import {
  layout, html, esc, num, compact, clock, dateLabel, runRow, empty, avatar, rankPill, errorPage, spark, bars, carLabel,
} from "../_lib/html.js";

function tally(rows, key) {
  const counts = new Map();
  for (const row of rows) {
    const value = String(row[key] || "").trim();
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function taglist(pairs, limit = 6) {
  if (!pairs.length) return "";
  return `<ul class="taglist">${pairs
    .slice(0, limit)
    .map(([label, count]) => `<li><span>${esc(label)}</span><small>×${count}</small></li>`)
    .join("")}</ul>`;
}

export async function onRequestGet({ env, params }) {
  const name = String(params.name || "").toLowerCase();
  const local = await profileRow(env, name);
  const found = await lbProfile(env, name);
  if (!found && !local) return errorPage(404, "Nobody by that name", "Check the spelling, or look on the rankings.");

  const history = (await playerHistory(env, name, 100))
    .filter((row) => row.name === name || row.team.some((m) => m.name === name))
    .sort((a, b) => String(a.created).localeCompare(String(b.created)));

  const perMap = [];
  for (const [id] of MAPS) {
    const row = await playerOnMap(env, name, id);
    if (row) perMap.push(row);
  }

  const display = (found && found.name) || (local && local.display) || name;
  const ours = await recentRuns(env, name, 20);
  const totals = await stats(env, name);
  const accent = local ? local.accent : 343;
  const shareable = [];
  for (const [id, label] of MAPS) {
    if (await bestCurve(env, name, id)) shareable.push([id, label]);
  }

  const bestOf = (key) => history.reduce((max, row) => Math.max(max, Number(row[key]) || 0), 0);
  const teamRuns = history.filter((row) => row.mode === "team");
  const partners = new Map();
  for (const row of teamRuns) {
    for (const member of row.team) {
      if (!member.name || member.name === name) continue;
      partners.set(member.name, (partners.get(member.name) || 0) + 1);
    }
  }
  const partnerList = [...partners.entries()].sort((a, b) => b[1] - a[1]);
  const speeds = history.map((row) => row.speed).filter((v) => v > 0);
  const cars = new Set(history.map((row) => row.car).filter(Boolean));

  const headline = found
    ? `<p class="hero__figure"><span class="hero__figure-value num">${num(found.position)}</span>
       <span class="hero__figure-label">global · of ${compact(found.total)}</span></p>`
    : "";

  const mapBars = perMap.length
    ? bars(perMap.slice().sort((a, b) => b.score - a.score).map((row) => [mapName(row.map), row.score]), { height: 92 })
    : empty("No scored maps.");

  const formChart = history.length > 1
    ? spark(history.map((row) => row.score), { height: 92 })
    : empty("Not enough runs for a trend yet.");

  const range = speeds.length
    ? (() => {
        const max = Math.max(...speeds);
        const min = Math.min(...speeds);
        const avg = Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length);
        const at = (v) => ((v - min) / Math.max(1, max - min)) * 100;
        return `<div class="rangebar" role="img" aria-label="Average speed ${avg} kilometres per hour">
          <span class="rangebar__fill" style="left:${at(min).toFixed(1)}%;width:${Math.max(2, at(max) - at(min)).toFixed(1)}%"></span>
          <span class="rangebar__mark" style="left:${at(avg).toFixed(1)}%"></span>
        </div>
        <p class="rangebar__cap"><span>${num(min)}</span><b>${num(avg)} avg</b><span>${num(max)}</span></p>`;
      })()
    : "";

  const recent = history.slice(-10).reverse();

  const body = `
<header class="hero" data-reveal>
  <div class="hero__id">
    ${avatar(found ? found.pfp : local && local.pfp, display, 96)}
    <div class="hero__names">
      <p class="kicker">${found ? `${esc(found.rankName || "unranked")} driver` : "driver"}</p>
      <h1 class="hero__name">${esc(display)}</h1>
      <p class="hero__call">@${esc(name)}</p>
      ${found ? `<p class="hero__since">${esc(found.percentile_range || "")} · ${esc(mapName(found.map))}</p>` : ""}
    </div>
    ${headline}
  </div>
  ${found ? `<p class="hero__bio">Best ${compact(found.score)} in the ${esc(found.car)}, ${esc(num(found.distance))} km at ${esc(found.speed)} km/h.</p>` : ""}
  <div class="hero__links">
    ${shareable.length ? `<button class="btn" type="button" id="share">Share a pace</button>` : ""}
    <a class="btn btn--ghost" href="/rankings">Rankings</a>
  </div>
  <p class="share-out" id="share-out" hidden></p>
</header>

<div class="grid grid--2">
  <section class="section panel">
    <div class="section__head"><h2 class="section__title">Pace over time</h2>
      <div class="section__meta"><span class="section__note">${num(history.length)} scored run${history.length === 1 ? "" : "s"} · ${num(cars.size)} car${cars.size === 1 ? "" : "s"}</span></div></div>
    ${formChart}
  </section>
  <section class="section panel">
    <div class="section__head"><h2 class="section__title">Bests by map</h2>
      <div class="section__meta"><span class="section__note">highest score first</span></div></div>
    ${mapBars}
  </section>
</div>

<section class="section panel">
  <div class="section__head"><h2 class="section__title">How they run</h2>
    <div class="section__meta"><span class="section__note">${teamRuns.length ? `${num(teamRuns.length)} team run${teamRuns.length === 1 ? "" : "s"}` : "solo only"}</span></div></div>
  ${range}
  <div class="cols">
    <div><p class="kicker">Tyre</p>${taglist(tally(history, "tyre"))}</div>
    <div><p class="kicker">Camera</p>${taglist(tally(history, "camera"))}</div>
    <div><p class="kicker">Input</p>${taglist(tally(history, "input"))}</div>
    <div><p class="kicker">Map</p>${taglist(tally(history, "map").map(([k, v]) => [mapName(k), v]))}</div>
  </div>
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Team</h2>
    <div class="section__meta"><span class="section__note">Proximity runs score for both drivers</span></div></div>
  ${partnerList.length
    ? `<ul class="partners">${partnerList
        .slice(0, 12)
        .map(([partner, count]) => `<li><a href="/u/${encodeURIComponent(partner)}">@${esc(partner)}</a><small>${count} run${count === 1 ? "" : "s"}</small></li>`)
        .join("")}</ul>`
    : empty("No team runs recorded.")}
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Latest scored runs</h2></div>
  <ul class="feedline">${recent
    .map(
      (row) => `<li>
      <span class="feedline__when">${esc(dateLabel(row.created))}</span>
      <span class="feedline__car">${esc(carLabel(row.car))}</span>
      <span class="feedline__map">${esc(mapName(row.map))}${row.mode === "team" ? " · team" : ""}</span>
      <span class="feedline__score">${compact(row.score)}</span>
    </li>`
    )
    .join("")}</ul>
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Published runs</h2>
    <div class="section__meta"><span class="section__note">${num(totals ? totals.runs : 0)} with curves</span></div></div>
  <ul class="runlist">${ours.map((r) => runRow(r, name)).join("")}</ul>
  ${ours.length ? "" : empty("No published runs.", "The overlay posts these once linked.")}
</section>

<script>
${shareable.length ? `const targets = ${JSON.stringify(shareable)};` : "const targets = [];"}
const button = document.getElementById("share");
if (button) button.addEventListener("click", async () => {
  const pick = targets.length === 1 ? targets[0][0] : (prompt("Which map? " + targets.map(t => t[1]).join(", ")) || targets[0][0]);
  const map = targets.find(t => t[0] === pick || t[1].toLowerCase() === String(pick).toLowerCase());
  if (!map) return;
  button.disabled = true;
  const res = await fetch("/api/pace", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: ${JSON.stringify(name)}, map: map[0] }),
  });
  const data = await res.json();
  button.disabled = false;
  const out = document.getElementById("share-out");
  out.hidden = false;
  out.innerHTML = data.code
    ? 'Pace code <b class="mono">' + data.code + "</b> for " + map[1] + ' — <a href="/p/' + data.code + '">share page</a>'
    : (data.error || "Could not make a code.");
});
</script>`;

  return html(layout(display, body, { accent, description: `${display} on Outpace.` }));
}
