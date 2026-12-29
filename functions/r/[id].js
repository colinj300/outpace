import { runById, stats } from "../_lib/db.js";
import { layout, esc, num, km, clock, dateLabel, timeLabel, titleCase, errorPage } from "../_lib/html.js";

function curveSvg(points) {
  if (!points.length) return "";
  const top = Math.max(...points.map((p) => p.d), 1);
  const peak = Math.max(...points.map((p) => p.s), 1);
  const coords = points
    .map((p) => `${((p.d / top) * 100).toFixed(2)},${(40 - (p.s / peak) * 40).toFixed(2)}`)
    .join(" ");
  const area = `0,40 ${coords} 100,40`;
  return `<div class="curveblock"><h2 class="section__title">The run</h2>
  <svg class="curve" viewBox="0 0 100 40" preserveAspectRatio="none" height="200" role="img"
    aria-label="Score curve peaking at ${num(peak)}"> 
    <polygon class="curve__area" fill="rgba(80,220,160,0.16)" points="${area}"/>
    <polyline class="curve__line" pathLength="4000" points="${coords}"/>
  </svg></div>`;
}

export async function onRequestGet({ env, params, data }) {
  const run = await runById(env, params.id);
  if (!run) return errorPage(data.user, 404, "No such run", "It may have been deleted, or the link is wrong.");
  const owner = await env.DB.prepare(`SELECT id, handle, name, public, accent FROM users WHERE id = ?`)
    .bind(run.user_id)
    .first();
  if (!owner) return errorPage(data.user, 404, "No such run", "The owner is gone.");
  if (!owner.public && (!data.user || data.user.id !== owner.id)) {
    return errorPage(data.user, 403, "That run is unlisted", "The owner hides their profile.", owner.accent);
  }

  let points = [];
  let tags = [];
  try {
    points = JSON.parse(run.curve || "[]");
  } catch {
    points = [];
  }
  try {
    tags = JSON.parse(run.tags || "[]");
  } catch {
    tags = [];
  }
  const totals = await stats(env, owner.id);

  return new Response(
    layout(
      data.user,
      `${num(run.peak)} · ${titleCase(run.car)}`,
      `<article class="runpage">
        <header class="pagehead pagehead--tinted" style="--card-hue:${owner.accent}">
          <p class="crumbs"><a href="/u/${esc(owner.handle)}">@${esc(owner.handle)}</a>
            <span class="dot" aria-hidden="true"></span>
            <time datetime="${new Date(run.ts).toISOString()}">${esc(dateLabel(run.ts))} ${esc(timeLabel(run.ts))}</time></p>
          <h1 class="runpage__peak num">${num(run.peak)}<small>points</small></h1>
          <p class="runpage__where">${esc(titleCase(run.car))} <span class="dot" aria-hidden="true"></span>
            ${esc(titleCase(run.track))} <span class="dot" aria-hidden="true"></span> ${esc(run.session)}</p>
          ${tags.length ? `<p class="runpage__chips">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</p>` : ""}
        </header>
        ${curveSvg(points)}
        ${run.note ? `<blockquote class="note">${esc(run.note)}</blockquote>` : ""}
        <dl class="statgrid statgrid--tight">
          <div class="stat"><dt class="stat__label">Distance</dt><dd class="stat__value num">${km(run.dist)}</dd></div>
          <div class="stat"><dt class="stat__label">Time</dt><dd class="stat__value num">${clock(run.time)}</dd></div>
          <div class="stat"><dt class="stat__label">Points per second</dt><dd class="stat__value num">${num(run.time ? run.peak / run.time : 0)}</dd></div>
          <div class="stat"><dt class="stat__label">Driver</dt><dd class="stat__value" style="font-size:15px">
            <a href="/u/${esc(owner.handle)}">@${esc(owner.handle)}</a></dd></div>
        </dl>
        <p class="hint">${num(totals.runs)} runs on that account.</p>
      </article>`,
      { accent: owner.accent, description: `${num(run.peak)} points in ${titleCase(run.car)} on ${titleCase(run.track)}.` }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
