import { MAPS, topScores, thresholds, mapName, rankTone } from "./_lib/nohesi.js";
import { layout, html, esc, num, compact, scoreRow, empty, errorPage, lbHead } from "./_lib/html.js";

const PAGE = 25;

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("map") || "";
  const map = MAPS.some(([id]) => id === requested) ? requested : MAPS[0][0];
  const page = Math.max(0, Math.min(40, Number(url.searchParams.get("page")) || 0));

  const rows = await topScores(env, map, PAGE, page * PAGE);
  const tiers = await thresholds(env, map);
  const byRank = new Map();
  for (const t of tiers) {
    const key = `${t.rank}|${t.tier}`;
    if (!byRank.has(key)) byRank.set(key, t.min_score);
  }
  const ladder = tiers
    .filter((t) => t.tier === 1)
    .slice(0, 8)
    .map(
      (t) => `<li style="--rank:${rankTone(t.rank)}"><b>${esc(t.rank)}</b>
        <span class="mono">${compact(t.min_score)}</span>
        <small>top ${num(t.lowest_position)}</small></li>`
    )
    .join("");

  const tabs = MAPS.map(
    ([id, label]) =>
      `<a class="${id === map ? "on" : ""}" href="/rankings?map=${encodeURIComponent(id)}">${esc(label)}</a>`
  ).join("");

  const pager = `<nav class="pager" aria-label="Pages">
    ${page > 0 ? `<a href="/rankings?map=${encodeURIComponent(map)}&page=${page - 1}">← previous</a>` : "<span></span>"}
    ${rows.length === PAGE ? `<a href="/rankings?map=${encodeURIComponent(map)}&page=${page + 1}">next →</a>` : "<span></span>"}
  </nav>`;

  const body = `
<header class="pagehead">
  <p class="kicker">Leaderboard</p>
  <h1>${esc(mapName(map))}</h1>
  <p class="pagehead__note">Scores and ranks read live from No Hesi. Page ${page + 1}.</p>
</header>
<nav class="tabs" aria-label="Map">${tabs}</nav>
${ladder ? `<ul class="ladder">${ladder}</ul>` : ""}
${lbHead(["Rank", "Driver", "Score"])}
<ol class="lbtable" start="${page * PAGE + 1}">${rows
    .map((r, i) => scoreRow(r, { place: page * PAGE + i + 1, top: rows[0] ? rows[0].score : 1, showMap: false }))
    .join("")}</ol>
${rows.length ? "" : empty("No scores on this map yet.")}
${pager}`;

  return html(layout(`Rankings · ${mapName(map)}`, body, { description: `No Hesi ${mapName(map)} leaderboard.` }));
}

export { errorPage };
