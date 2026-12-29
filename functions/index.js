import { topScores, MAPS } from "./_lib/nohesi.js";
import { recentRuns } from "./_lib/db.js";
import { layout, html, esc, num, compact, runRow, scoreRow, empty, lbHead } from "./_lib/html.js";

export async function onRequestGet({ env }) {
  const top = await topScores(env, "", 8);
  const { results } = await env.DB.prepare(
    `SELECT id, ts, car, track, peak, session, tags, name FROM runs ORDER BY ts DESC LIMIT 6`
  ).all();
  const published = results || [];

  const body = `
<section class="hero" data-reveal>
  <p class="kicker">No Hesi, on the record</p>
  <h1 class="hero__name">Race your best. Keep the receipts.</h1>
  <p class="hero__bio">Outpace reads the score out of the game and races you against your own line,
  live, with splits and a ghost. The overlay is free; the site is where the runs pile up.
  Everything below is read from the No Hesi leaderboard.</p>
  <div class="hero__links">
    <a class="btn" href="/start">Get the overlay</a>
    <a class="btn btn--ghost" href="/rankings">See the rankings</a>
  </div>
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Fastest right now</h2>
    <div class="section__meta"><a class="section__action" href="/rankings">All maps</a></div></div>
  ${lbHead()}
  <ol class="lbtable">${top
    .map((r, idx) => scoreRow(r, { place: idx + 1, top: top[0] ? top[0].score : 1 }))
    .join("")}</ol>
  ${top.length ? "" : empty("The leaderboard is quiet.", "It reads live from No Hesi when you load a map.")}
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Just published</h2>
    <div class="section__meta"><a class="section__action" href="/feed">Everything</a></div></div>
  <ul class="runlist">${published.map((r) => runRow(r, r.name)).join("")}</ul>
  ${published.length ? "" : empty("Nothing published yet.", "Pair the overlay and finish a run.")}
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Maps</h2></div>
  <ul class="maps">${MAPS.map(
    ([id, label]) => `<li><a href="/rankings?map=${encodeURIComponent(id)}">${esc(label)}</a></li>`
  ).join("")}</ul>
</section>`;

  return html(layout("", body, { description: "Live No Hesi score against your best, and a record of every run." }));
}
