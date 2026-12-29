import { runById } from "../_lib/db.js";
import { mapName } from "../_lib/nohesi.js";
import { layout, html, esc, num, km, clock, dateLabel, timeLabel, carLabel, errorPage } from "../_lib/html.js";

function curve(points) {
  if (!points || points.length < 2) return "";
  const top = Math.max(...points.map((p) => p.d), 1);
  const peak = Math.max(...points.map((p) => p.s), 1);
  const line = points
    .map((p) => `${((p.d / top) * 100).toFixed(2)},${(40 - (p.s / peak) * 40).toFixed(2)}`)
    .join(" ");
  return `<div class="curveblock"><svg class="curve" viewBox="0 0 100 40" preserveAspectRatio="none"
    height="200" role="img" aria-label="Score curve, peak ${num(peak)}">
    <polygon class="curve__area" fill="rgba(80,220,160,0.16)" points="0,40 ${line} 100,40"/>
    <polyline class="curve__line" pathLength="4000" points="${line}"/></svg></div>`;
}

export async function onRequestGet({ env, params }) {
  const run = await runById(env, params.id);
  if (!run) return errorPage(404, "No such run", "It may have been deleted, or the link is wrong.");

  let points = [];
  try {
    points = JSON.parse(run.curve || "[]");
  } catch {
    points = [];
  }

  const body = `
<article class="runpage">
  <header class="pagehead pagehead--tinted">
    <p class="crumbs"><a href="/u/${encodeURIComponent(run.name)}">@${esc(run.name)}</a>
      <span class="dot" aria-hidden="true"></span>
      <time datetime="${new Date(run.ts).toISOString()}">${esc(dateLabel(run.ts))} ${esc(timeLabel(run.ts))}</time></p>
    <h1 class="runpage__peak num">${num(run.peak)}<small>points</small></h1>
    <p class="runpage__where">${esc(carLabel(run.car))} <span class="dot" aria-hidden="true"></span>
      ${esc(mapName(run.track))} <span class="dot" aria-hidden="true"></span> ${esc(run.session)}</p>
  </header>
  ${curve(points)}
  ${run.note ? `<blockquote class="note">${esc(run.note)}</blockquote>` : ""}
  <dl class="statgrid statgrid--tight">
    <div class="stat"><dt class="stat__label">Distance</dt><dd class="stat__value num">${esc(km(run.dist))}</dd></div>
    <div class="stat"><dt class="stat__label">Time</dt><dd class="stat__value num">${esc(clock(run.time))}</dd></div>
    <div class="stat"><dt class="stat__label">Points per second</dt><dd class="stat__value num">${num(run.time ? run.peak / run.time : 0)}</dd></div>
    <div class="stat"><dt class="stat__label">Driver</dt>
      <dd class="stat__value" style="font-size:15px"><a href="/u/${encodeURIComponent(run.name)}">@${esc(run.name)}</a></dd></div>
  </dl>
</article>`;

  return html(layout(`${num(run.peak)} · ${carLabel(run.car)}`, body, { description: `${num(run.peak)} in ${carLabel(run.car)}.` }));
}
