import { MAPS, mapName, rankTone } from "./_lib/nohesi.js";
import { mapBoard, DEPTH } from "./_lib/board.js";
import { layout, html, esc, num, compact, scoreRow, empty, lbHead, findForm, staleNote } from "./_lib/html.js";

const PAGE = 25;
const LAST = DEPTH / PAGE - 1;

// One entry per rank: the score that gets you in at its lowest tier.
function ladder(tiers) {
  const ranks = new Map();
  for (const t of tiers) {
    const held = ranks.get(t.rank);
    if (!held || t.lowest_position > held.lowest_position) ranks.set(t.rank, t);
  }
  return [...ranks.values()].sort((a, b) => a.lowest_position - b.lowest_position);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("map") || "";
  const map = MAPS.some(([id]) => id === requested) ? requested : MAPS[0][0];
  const page = Math.max(0, Math.min(LAST, Math.floor(Number(url.searchParams.get("page"))) || 0));
  const link = (p, id = map) => `/rankings?map=${encodeURIComponent(id)}${p ? `&page=${p}` : ""}`;

  const rows = await mapBoard(env, map, PAGE, page * PAGE, { complete: true });
  const tiers = rows.tiers;
  const down = rows.ok === false;
  const steps = ladder(tiers);
  const more = rows.length === PAGE && page < LAST;
  const from = page * PAGE + 1;
  const to = page * PAGE + rows.length;

  const tabs = MAPS.map(
    ([id, label]) => `<a href="${esc(link(0, id))}"${id === map ? ' aria-current="page"' : ""}>${esc(label)}</a>`
  ).join("");

  const pager =
    page > 0 || more
      ? `<nav class="pager" aria-label="Pages">
    ${page > 0 ? `<a class="btn btn--ghost" rel="prev" href="${esc(link(page - 1))}">Previous ${PAGE}</a>` : "<span></span>"}
    <p class="pager__at num">${rows.length ? `${num(from)} to ${num(to)}` : `page ${page + 1}`}</p>
    ${more ? `<a class="btn btn--ghost" rel="next" href="${esc(link(page + 1))}">Next ${PAGE}</a>` : "<span></span>"}
  </nav>`
      : "";

  const none = down
    ? empty("The No Hesi leaderboard is not answering.", "These scores come live from there. Reload in a minute.")
    : page > 0
      ? empty("The board ends before this page.", "", `<p><a class="btn btn--ghost" href="${esc(link(0))}">Back to the top</a></p>`)
      : empty("No scores on this map yet.");

  const body = `
<header class="pagehead pagehead--wide">
  <div><h1>${esc(mapName(map))}</h1>
  <p class="pagehead__note">Every driver's best run on this map, read from No Hesi.</p></div>
  ${findForm()}
</header>
<nav class="tabs" aria-label="Map">${tabs}</nav>
${
  steps.length
    ? `<section class="ladderbox" aria-labelledby="ladder-h"><h2 id="ladder-h">Score to reach each rank</h2>
  <ul class="ladder">${steps
    .map(
      (t) => `<li style="--rank:${rankTone(t.rank)}"><b>${esc(t.rank)}</b><span class="num">${compact(t.min_score)}</span>
      <small>top ${num(t.lowest_position)}</small></li>`
    )
    .join("")}</ul></section>`
    : ""
}
${
  rows.length
    ? `${staleNote(rows)}${lbHead()}<ol class="lbtable" start="${from}">${rows
        .map((r, i) => scoreRow(r, { place: from + i, top: rows.top, showMap: false }))
        .join("")}</ol>
  <p class="hint">${rows.filling ? "Still reading some drivers from No Hesi, so a few places may shift over the next minutes. " : ""}Everyone is listed on every map they have scored on, down to place ${num(DEPTH)}.</p>`
    : none
}
${pager}`;

  return html(
    layout(`${mapName(map)} rankings${page ? `, page ${page + 1}` : ""}`, body, {
      path: link(page),
      noindex: !rows.length,
      description: `The No Hesi ${mapName(map)} leaderboard: best scores, ranks and the score each rank needs.`,
    }),
    down ? 503 : 200,
    rows.filling ? { "cache-control": "no-store" } : {}
  );
}
