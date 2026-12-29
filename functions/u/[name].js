import { profile as lbProfile, playerOnMap, MAPS, mapName } from "../_lib/nohesi.js";
import { recentRuns, profileRow, stats, bestCurve } from "../_lib/db.js";
import { layout, html, esc, num, compact, km, runRow, empty, avatar, rankPill, errorPage } from "../_lib/html.js";

export async function onRequestGet({ env, params }) {
  const name = String(params.name || "").toLowerCase();
  const local = await profileRow(env, name);
  const found = await lbProfile(env, name);
  if (!found && !local) return errorPage(404, "Nobody by that name", "Check the spelling, or look on the rankings.");

  const perMap = [];
  for (const [id] of MAPS) {
    const row = await playerOnMap(env, name, id);
    if (row) perMap.push(row);
  }
  const display = (found && found.name) || (local && local.display) || name;
  const ours = await recentRuns(env, name, 30);
  const totals = await stats(env, name);
  const accent = local ? local.accent : 158;
  const shareable = [];
  for (const [id, label] of MAPS) {
    if (await bestCurve(env, name, id)) shareable.push([id, label]);
  }

  const headline = found
    ? `<p class="hero__figure"><span class="hero__figure-value num">${num(found.position)}</span>
       <span class="hero__figure-label">global · of ${compact(found.total)}</span></p>`
    : "";

  const mapCards = perMap
    .map(
      (row) => `<li class="card combo" data-reveal>
      <p class="kicker">${esc(mapName(row.map))}</p>
      <p class="combo__best num">${compact(row.score)}</p>
      <p class="combo__sub">#${num(row.position)} of ${compact(row.total)} · ${esc(row.car)}</p>
      <p class="combo__sub">${num(row.distance)} km · ${esc(row.speed)} km/h · ${esc(row.passed)} passed</p>
      ${rankPill(row.rankName, row.tier)}
    </li>`
    )
    .join("");

  const body = `
<header class="hero" data-reveal>
  <div class="hero__id">
    ${avatar(found ? found.pfp : local && local.pfp, display, 96)}
    <div class="hero__names">
      <p class="kicker">${found ? `${esc(found.rankName || "unranked")} driver` : "driver"}</p>
      <h1 class="hero__name">${esc(display)}</h1>
      <p class="hero__call">@${esc(name)}</p>
      ${found ? `<p class="hero__since">${esc(found.percentile_range || "")} on ${esc(mapName(found.map))}</p>` : ""}
    </div>
    ${headline}
  </div>
  ${found ? `<p class="hero__bio">Best ${compact(found.score)} in the ${esc(found.car)}, ${num(found.distance)} km at ${esc(found.speed)} km/h.</p>` : ""}
  <div class="hero__links">
    ${shareable.length ? `<button class="btn" type="button" id="share">Share a pace</button>` : ""}
    ${local ? `<a class="btn btn--ghost" href="/rankings">Rankings</a>` : ""}
  </div>
  <p class="share-out" id="share-out" hidden></p>
</header>

${mapCards ? `<section class="section"><div class="section__head"><h2 class="section__title">Bests by map</h2></div>
  <ul class="grid grid--cards">${mapCards}</ul></section>` : ""}

<section class="section">
  <div class="section__head"><h2 class="section__title">Published runs</h2>
    <div class="section__meta"><span class="section__note">${num(totals ? totals.runs : 0)} runs with curves</span></div></div>
  <ul class="runlist">${ours.map((r) => runRow(r, name)).join("")}</ul>
  ${ours.length ? "" : empty("No published runs.", "The overlay posts these once paired.")}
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
