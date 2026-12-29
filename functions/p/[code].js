import { mapName } from "../_lib/nohesi.js";
import { layout, html, esc, num, compact, km, clock, avatar, errorPage, empty } from "../_lib/html.js";

function curve(points) {
  if (!points || points.length < 2) return "";
  const top = Math.max(...points.map((p) => p.d), 1);
  const peak = Math.max(...points.map((p) => p.s), 1);
  const line = points
    .map((p) => `${((p.d / top) * 100).toFixed(2)},${(40 - (p.s / peak) * 40).toFixed(2)}`)
    .join(" ");
  return `<div class="curveblock"><svg class="curve" viewBox="0 0 100 40" preserveAspectRatio="none"
    height="200" role="img" aria-label="Shared pace curve, peaking at ${num(peak)}">
    <polygon class="curve__area" fill="rgba(80,220,160,0.16)" points="0,40 ${line} 100,40"/>
    <polyline class="curve__line" pathLength="4000" points="${line}"/></svg></div>`;
}

export async function onRequestGet({ env, params }) {
  const code = String(params.code || "").toUpperCase().slice(0, 8);
  const row = await env.DB.prepare(`SELECT * FROM paces WHERE code = ?`).bind(code).first();
  if (!row) return errorPage(404, "No pace with that code", "Codes are six characters and case does not matter.");

  let points = [];
  try {
    points = JSON.parse(row.curve);
  } catch {
    points = [];
  }
  const profile = await env.DB.prepare(`SELECT pfp, display, accent FROM profiles WHERE name = ?`).bind(row.name).first();

  const body = `
<header class="pagehead" data-reveal>
  <p class="kicker">Shared pace</p>
  <h1 class="runpage__peak num">${compact(row.best)}<small>points</small></h1>
  <p class="runpage__where">${esc(mapName(row.map))} <span class="dot" aria-hidden="true"></span> ${esc(km(0))}
    <span class="dot" aria-hidden="true"></span> ${esc(clock(row.time))}</p>
  <p class="runpage__chips">
    <span class="chip">${esc(row.car)}</span>
    <span class="chip chip--mute">used ${num(row.uses)}×</span>
  </p>
</header>

<div class="card pacebox">
  <p class="kicker">Code</p>
  <p class="pacecode mono">${esc(code)}</p>
  <p class="hint">In Outpace: <b>Pace</b> tab → <b>Follow a code</b> → paste it. The overlay then
  races you against this line instead of your own best.</p>
  <p><button class="btn" type="button" data-copy="${esc(code)}" data-copy-done="Copied">Copy code</button>
    <button class="btn btn--ghost" type="button" data-copy="https://outpace.rip/p/${esc(code)}" data-copy-done="Copied">Copy link</button></p>
</div>

${curve(points)}

<div class="who">
  ${avatar(profile && profile.pfp, row.name, 44)}
  <p>Set by <a href="/u/${encodeURIComponent(row.name)}">@${esc(row.name)}</a></p>
</div>
${points.length ? "" : empty("This pace has no curve points.")}`;

  return html(layout(`Pace ${code}`, body, { accent: profile ? profile.accent : 158, description: `A shared ${mapName(row.map)} pace on Outpace.` }));
}
