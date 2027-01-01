import { profileResult, playerOnMap, playerHistory, thresholds, MAPS, mapName } from "../_lib/nohesi.js";
import { recentRuns, profileRow, stats, bestCurve } from "../_lib/db.js";
import {
  layout, html, esc, num, compact, when, runRow, empty, avatar, rankPill, errorPage, carLabel, standing, verifiedBadge, staleNote, ordinal,
} from "../_lib/html.js";
import { mapScale, records, tierOn } from "../_lib/board.js";

const plural = (n, word) => `${num(n)} ${word}${n === 1 ? "" : "s"}`;
const tierName = (t) => (t.tier ? `${t.rank} ${t.tier}` : t.rank);

// How far to the next score that would change the tier, if the board says.
function climb(row, tiers) {
  const steps = tiers
    .filter((t) => Number(t.min_score) > 0)
    .sort((a, b) => a.min_score - b.min_score || b.lowest_position - a.lowest_position);
  if (!steps.length) return null;
  const own = tierName({ rank: row.rankName, tier: row.tier });
  const next = steps.find((t) => t.min_score > row.score && tierName(t) !== own);
  if (!next) return { top: true };
  const floor = Math.max(0, ...steps.filter((t) => t.min_score <= row.score).map((t) => t.min_score));
  const done = ((row.score - floor) / (next.min_score - floor)) * 100;
  return { name: tierName(next), gap: next.min_score - row.score, done: Math.max(1, Math.min(99, done)) };
}

// One column of the scorecard. The bar is the only thing compared between maps,
// so it is the only thing drawn to the same scale.
function mapCard([id, label], row, tiers, record, { ok, strongest }) {
  const title = `<h3><a href="/rankings?map=${encodeURIComponent(id)}">${esc(label)}</a></h3>`;
  if (!row) {
    return `<li class="mapcard mapcard--none"><div class="mapcard__head">${title}</div>
  <p class="mapcard__score num" aria-hidden="true">–</p><p class="mapcard__pos">${ok ? "No score on this map" : "Waiting for No Hesi"}</p></li>`;
  }
  const top = record && record.score >= row.score ? record : { name: row.name, score: row.score };
  const held = tierOn(tiers, row.score) || { rank: row.rankName, tier: row.tier };
  const scale = mapScale(tiers, top.score);
  const certified = tiers.find((t) => /certified/i.test(t.rank));
  const next = climb({ ...row, rankName: held.rank, tier: held.tier }, tiers);
  const own = top.score === row.score;
  const drive = [row.distance && `${num(row.distance)} km`, row.speed && `${num(Math.round(row.speed))} km/h average`].filter(Boolean);
  return `<li class="mapcard${strongest ? " mapcard--best" : ""}">
  <div class="mapcard__head">${title}${rankPill(held.rank, held.tier)}</div>
  <p class="mapcard__score num">${compact(row.score)}</p>
  <p class="mapcard__pos">${row.position ? `<b>${ordinal(row.position)}</b>${row.total ? ` of ${num(row.total)}` : ""}` : "Unranked"}</p>
  ${
    scale
      ? `<div class="scale" role="img" aria-label="${esc(
          own ? "Holds the record on this map" : `${Math.round((row.score / top.score) * 100)} percent of the record, ${compact(top.score)} by ${top.name}`
        )}"><i style="--at:${(scale(row.score) / 100).toFixed(4)}"></i>${
          certified ? `<s style="left:${scale(certified.min_score).toFixed(2)}%"></s>` : ""
        }</div>
  <p class="mapcard__record">${
    own ? "<b>Map record</b>" : `<b class="num">${(row.score / top.score) * 100 < 1 ? "under 1" : Math.round((row.score / top.score) * 100)}%</b> of the record, <span class="num">${compact(top.score)}</span> by ${esc(top.name)}`
  }</p>`
      : ""
  }
  <p class="mapcard__next">${!next ? "" : next.top ? "Top tier on this map" : `<b class="num">${compact(next.gap)}</b> short of ${esc(next.name)}`}</p>
  <p class="mapcard__how">${[esc(carLabel(row.car)), ...drive].filter(Boolean).join(", ")}<br>${when(row.created)}</p>
</li>`;
}

export async function onRequestGet({ env, params }) {
  const name = String(params.name || "").toLowerCase();
  // one upstream round: an unknown name wastes a few calls, a known one waits half as long
  const [local, result, bests, tiers] = await Promise.all([
    profileRow(env, name),
    profileResult(env, name),
    Promise.all(MAPS.map(([id]) => playerOnMap(env, name, id))),
    Promise.all(MAPS.map(([id]) => thresholds(env, id))),
  ]);
  const found = result.row;
  if (!found && !local) {
    return result.ok
      ? errorPage(404, "Nobody by that name", "No Hesi has no scored run under it. Check the spelling, or try the name shown on the leaderboard.", {
          find: true,
          value: name.slice(0, 32),
          path: "/u/",
        })
      : errorPage(503, "The leaderboard is not answering", "Profiles are read from No Hesi, and it is not responding right now. Reload in a minute.", { path: "/u/" });
  }
  const listed = !local || local.listed !== 0;

  const [ours, totals, curves, tops] = await Promise.all([
    listed ? recentRuns(env, name, 20) : [],
    listed ? stats(env, name) : null,
    Promise.all(MAPS.map(([id]) => (listed ? bestCurve(env, name, id) : null))),
    records(env),
  ]);

  // successive bests per map: what we have recorded, plus what the board shows now
  const seed = [...bests, found].filter((row) => row && row.score > 0);
  const known = new Map();
  for (const row of [...(await playerHistory(env, name, { seed })), ...seed]) {
    if (row && row.score > 0) known.set(`${row.map}|${row.score}`, row);
  }
  const history = [...known.values()].sort((a, b) => String(a.created).localeCompare(String(b.created)));
  // where they stand on each map; the best of those is the headline, because
  // places compare between maps and scores do not
  const placed = bests
    .map((row, i) => ({
      row,
      label: MAPS[i][1],
      tier: (row && (tierOn(tiers[i] || [], row.score) || { rank: row.rankName, tier: row.tier })) || {},
      share: row && row.position && row.total ? row.position / row.total : Infinity,
    }))
    .filter((p) => p.share < Infinity)
    .sort((a, b) => a.share - b.share);
  const lead = placed[0];
  const certified = placed.filter((p) => /certified/i.test(p.tier.rank || "")).length;
  const driven = bests.filter(Boolean).length;

  const partners = new Map();
  for (const row of history) {
    for (const member of row.team || []) {
      if (!member.name || member.name.toLowerCase() === name) continue;
      partners.set(member.name, (partners.get(member.name) || 0) + 1);
    }
  }

  const display = (found && found.name) || (local && local.display) || name;
  const shareable = MAPS.filter((_, i) => curves[i]);
  const size = display.length > 20 ? "s" : display.length > 11 ? "m" : "l";
  const older = history.slice().reverse().slice(0, 12);
  const published = totals ? Number(totals.runs) || 0 : 0;

  const body = `
<header class="driver">
  <div class="driver__id">
    ${avatar(found ? found.pfp : local && local.pfp, display, 88)}
    <div class="driver__names">
      <h1 data-size="${size}">${esc(display)}</h1>
      <p class="driver__marks">${lead ? rankPill(lead.tier.rank, lead.tier.tier) : ""}${local && local.verified ? verifiedBadge : ""}</p>
    </div>
    ${
      lead
        ? `<p class="driver__figure"><b class="num">${ordinal(lead.row.position)}</b>
      <span>on ${esc(lead.label)}<br>${esc(standing(lead.row.position, lead.row.total))} of ${num(lead.row.total)}</span></p>`
        : ""
    }
  </div>
  <p class="driver__best">${
    lead
      ? `${driven > 1 ? `Strongest on ${esc(lead.label)}. ` : ""}${certified ? `Certified on ${certified === MAPS.length ? "every map" : `${certified} of ${MAPS.length} maps`}.` : `Scored on ${driven} of ${MAPS.length} maps.`}`
      : result.ok
        ? found ? "On the No Hesi leaderboard, without a place on a scoring map yet." : "Linked to the overlay. No scored run on the No Hesi leaderboard yet."
        : "The No Hesi leaderboard is not answering, so places are missing for now."
  }</p>
  ${
    shareable.length
      ? `<div class="share js-only"><div class="share__row">${shareable
          .map(
            ([id, label]) =>
              `<button class="btn${shareable.length > 1 ? " btn--ghost" : ""}" type="button" data-pace-name="${esc(name)}" data-pace-map="${esc(id)}">Share a pace${shareable.length > 1 ? ` on ${esc(label)}` : ""}</button>`
          )
          .join("")}</div><p class="share__out" role="status"></p></div>`
      : ""
  }
  ${staleNote(result)}
</header>

<section class="section">
  <div class="section__head"><h2 class="section__title">Best on each map</h2></div>
  <ul class="scorecard">${MAPS.map((m, i) =>
    mapCard(m, bests[i], tiers[i] || [], tops[m[0]], { ok: result.ok, strongest: Boolean(lead && driven > 1 && lead.row === bests[i]) })
  ).join("")}</ul>
  ${driven ? `<p class="hint">Scores run higher on some maps than others, so compare the bars. Each one goes from the lowest ranked score on that map to its record, on a log scale. The notch is Certified.</p>` : ""}
</section>

${
  partners.size
    ? `<section class="section">
  <div class="section__head"><h2 class="section__title">Team partners</h2></div>
  <ul class="partners">${[...partners.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([who, count]) => `<li><a href="/u/${encodeURIComponent(who)}">${esc(who)}</a> <small>${plural(count, "best")} together</small></li>`)
    .join("")}</ul>
</section>`
    : ""
}

${
  history.length > bests.filter(Boolean).length
    ? `<section class="section">
  <div class="section__head"><h2 class="section__title">How the bests moved</h2></div>
  <ul class="feedline">${older
    .map(
      (row) => `<li>${when(row.created, { cls: "feedline__when" })}
      <span class="feedline__car">${esc(carLabel(row.car))}</span>
      <span class="feedline__map">${esc(mapName(row.map))}${row.mode === "team" ? ", team" : ""}</span>
      <span class="feedline__score num">${compact(row.score)}</span></li>`
    )
    .join("")}</ul>
</section>`
    : ""
}

<section class="section">
  <div class="section__head"><h2 class="section__title">Published runs</h2>
    ${published ? `<div class="section__meta"><span class="section__note">${plural(published, "run")} with curves</span></div>` : ""}</div>
  ${
    ours.length
      ? `<ul class="runlist">${ours.map((r) => runRow(r, name, { owner: true })).join("")}</ul>`
      : empty("No curves from this driver.", "The leaderboard keeps the score; the overlay keeps the whole run.", `<p><a class="btn btn--ghost" href="/start">${local ? "Get the overlay" : "Is this you? Get the overlay"}</a></p>`)
  }
</section>`;

  return html(
    layout(display, body, {
      accent: local ? local.accent : 343,
      path: `/u/${encodeURIComponent(name)}`,
      noindex: !listed,
      description: lead
        ? `${display} on No Hesi: ${placed.map((p) => `${ordinal(p.row.position)} on ${p.label} with ${compact(p.row.score)}`).join(", ")}.`
        : `${display} on Outpace.`,
    })
  );
}
