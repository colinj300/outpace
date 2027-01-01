import { MAPS } from "./_lib/nohesi.js";
import { mapBoard } from "./_lib/board.js";
import { publicRuns } from "./_lib/db.js";
import { layout, html, esc, num, compact, runRow, empty, avatar, findForm } from "./_lib/html.js";
import { exampleRun } from "./_lib/plot.js";

const signed = (n) => `${n < 0 ? "-" : "+"}${compact(Math.abs(n))}`;

// The overlay's own panel, drawn from a formula: score, delta, line, splits.
function hud() {
  const run = exampleRun();
  const last = run.splits[run.splits.length - 1];
  const tone = (d) => (d >= 0 ? "good" : "bad");
  const strip = Array.from({ length: run.total }, (_, i) => {
    const split = run.splits[i];
    return `<i${split ? ` data-tone="${tone(split.delta)}" style="--n:${i}"` : ""}></i>`;
  }).join("");
  const [hx, hy] = run.head;
  const [, gy] = run.ghost;
  return `<figure class="hud">
  <div class="hud__head">
    <p><span class="hud__label">Against your best</span><b class="hud__delta num" data-tone="${tone(run.delta)}">${signed(run.delta)}</b></p>
    <p><span class="hud__label">Score</span><b class="hud__score num" data-drive>${num(run.score)}</b></p>
  </div>
  <div class="hud__plot">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img"
      aria-label="Example: a live score curve running ahead of a dashed line that marks the driver's best run.">
      <line class="plot__grid" x1="0" x2="100" y1="25" y2="25"/><line class="plot__grid" x1="0" x2="100" y1="50" y2="50"/>
      <line class="plot__grid" x1="0" x2="100" y1="75" y2="75"/>
      <polyline class="hud__ref" points="${run.ref}"/>
      <g class="hud__live"><polygon class="plot__fill" points="0,100 ${run.live} ${hx.toFixed(2)},100"/>
      <polyline class="plot__line" points="${run.live}"/></g>
      <line class="hud__now" x1="${hx.toFixed(2)}" x2="${hx.toFixed(2)}" y1="0" y2="100"/>
    </svg>
    <span class="hud__ghost" data-tone="${tone(run.delta)}" style="left:${hx.toFixed(2)}%;top:${gy.toFixed(2)}%"></span>
    <span class="plot__dot" style="left:${hx.toFixed(2)}%;top:${hy.toFixed(2)}%"></span>
    <span class="hud__tag hud__tag--live" style="left:${hx.toFixed(2)}%;top:${hy.toFixed(2)}%">now</span>
    <span class="hud__tag hud__tag--ref">your best</span>
  </div>
  <div class="hud__strip" aria-hidden="true">${strip}</div>
  <div class="hud__foot">
    <span>${(run.distance / 1000).toFixed(1)} km</span>
    <span data-tone="${tone(last.delta)}">${signed(last.delta)} at the ${num(last.d)} m split</span>
  </div>
  <figcaption>An example run, not a real one. The overlay draws this in game while you drive.</figcaption>
</figure>`;
}

const leaders = (id, label, rows) => `<section class="leader" aria-labelledby="l-${esc(id)}">
  <h3 id="l-${esc(id)}"><a href="/rankings?map=${encodeURIComponent(id)}">${esc(label)}</a></h3>
  <ol>${rows
    .map(
      (r, i) => `<li><span class="leader__place num">${i + 1}</span>${avatar(r.pfp, r.name, 28)}
      <a href="/u/${encodeURIComponent(r.name)}" title="${esc(r.name)}">${esc(r.name)}</a><b class="num">${compact(r.score)}</b></li>`
    )
    .join("")}</ol>
</section>`;

export async function onRequestGet({ env }) {
  const [published, ...boards] = await Promise.all([publicRuns(env, 6), ...MAPS.map(([id]) => mapBoard(env, id, 5))]);

  const body = `
<section class="front">
  <div class="front__copy">
    <h1><span>Race your best.</span> <span>Keep the receipts.</span></h1>
    <p class="front__lede">Outpace reads your No Hesi score out of the game and runs it against your own best line,
    metre for metre, with a split every 250. Finish a run and the curve lands here.</p>
    <div class="front__actions">
      <a class="btn" href="/start">Get the overlay</a>
      <a class="btn btn--ghost" href="/rankings">See the rankings</a>
    </div>
    <p class="hint">Free, for Windows, Content Manager and CSP.</p>
  </div>
  ${hud()}
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Leading each map</h2>
    <div class="section__meta"><a class="section__action" href="/rankings">Full rankings</a></div></div>
  ${
    boards.some((b) => b.length)
      ? `<div class="leaders">${MAPS.map(([id, label], i) => leaders(id, label, boards[i])).join("")}</div>`
      : empty("The leaderboard is not answering.", "These rows come live from No Hesi. Reload in a minute.")
  }
  <div class="leaders__find">${findForm()}</div>
</section>

<section class="section">
  <div class="section__head"><h2 class="section__title">Just published</h2>
    <div class="section__meta"><a class="section__action" href="/feed">All published runs</a></div></div>
  ${
    published.length
      ? `<ul class="runlist">${published.map((r) => runRow(r, r.name)).join("")}</ul>`
      : empty("No runs published yet.", "Install the overlay, finish a run, and it shows up here with its curve.", `<p><a class="btn btn--ghost" href="/start">How publishing works</a></p>`)
  }
</section>`;

  return html(layout("", body, { path: "/" }));
}
