import { runById, profileRow, runFlags } from "../_lib/db.js";
import { mapName } from "../_lib/nohesi.js";
import { layout, html, esc, num, compact, km, clock, when, carLabel, avatar, errorPage, verifiedBadge } from "../_lib/html.js";
import { curvePlot } from "../_lib/plot.js";

export async function onRequestGet({ env, params }) {
  const run = await runById(env, params.id);
  const driver = run ? await profileRow(env, run.name) : null;
  // moderated away: say the same thing as a run that never was
  if (!run || (driver && driver.listed === 0)) {
    return errorPage(404, "No such run", "It may have been deleted, or the link is missing a character.", { path: "/r/" });
  }

  let points = [];
  try {
    points = JSON.parse(run.curve || "[]");
  } catch {
    points = [];
  }
  const hidden = Number(run.hidden) > 0;
  const held = hidden || runFlags(run).length > 0;
  const plot = curvePlot(points, { label: "Score against distance" });
  const shown = (driver && driver.display) || run.name;
  const car = carLabel(run.car);
  const map = mapName(run.track);

  const body = `
<article class="runpage">
  <header class="runhead">
    <p class="crumbs"><a href="/feed">Published runs</a> ${when(run.ts, { time: true })}</p>
    <h1 class="runpage__peak num">${num(run.peak)}<small> points</small></h1>
    <p class="runpage__where">${esc(car)} on ${esc(map)}</p>
    <p class="runpage__chips"><span class="chip chip--mute">${esc(run.session)}</span>
      ${Number(run.verified) ? verifiedBadge : ""}
      ${held ? '<span class="flag flag--warn">held for a check</span>' : ""}</p>
  </header>
  ${held ? `<p class="hint">This run is outside what we normally see, so it stays off the public feed and cannot be shared as a pace.</p>` : ""}
  ${plot || `<p class="hint">This run was posted without a curve.</p>`}
  ${run.note && !hidden ? `<blockquote class="note">${esc(run.note)}</blockquote>` : ""}
  <dl class="statgrid">
    <div class="stat"><dt class="stat__label">Distance</dt><dd class="stat__value num">${esc(km(run.dist))}</dd></div>
    <div class="stat"><dt class="stat__label">Time</dt><dd class="stat__value num">${esc(clock(run.time))}</dd></div>
    <div class="stat"><dt class="stat__label">Points per second</dt><dd class="stat__value num">${compact(run.time ? Math.round(run.peak / run.time) : 0)}</dd></div>
    <div class="stat"><dt class="stat__label">Average speed</dt><dd class="stat__value num">${num(run.time ? Math.round((run.dist / run.time) * 3.6) : 0)}<small> km/h</small></dd></div>
  </dl>
  <div class="who">
    ${avatar(driver && driver.pfp, shown, 44)}
    <p>Driven by <a href="/u/${encodeURIComponent(run.name)}">${esc(shown)}</a></p>
    ${
      plot && !held
        ? `<div class="share js-only"><button class="btn btn--ghost" type="button" data-pace-run="${esc(run.id)}">Share this pace</button>
      <p class="share__out" role="status"></p></div>`
        : ""
    }
  </div>
</article>`;

  return html(
    layout(`${num(run.peak)} in the ${car}`, body, {
      accent: driver ? driver.accent : 343,
      path: `/r/${encodeURIComponent(run.id)}`,
      noindex: held,
      description: `${num(run.peak)} points on ${map} by ${shown}, ${km(run.dist)} in ${clock(run.time)}.`,
    })
  );
}
