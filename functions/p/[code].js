import { mapName } from "../_lib/nohesi.js";
import { profileRow } from "../_lib/db.js";
import { layout, html, esc, num, compact, km, clock, carLabel, avatar, errorPage, ORIGIN, OVERLAY as ui } from "../_lib/html.js";
import { curvePlot } from "../_lib/plot.js";

export async function onRequestGet({ env, params }) {
  const code = String(params.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const row = await env.DB.prepare(`SELECT * FROM paces WHERE code = ?`).bind(code).first();
  if (!row) return errorPage(404, "No pace with that code", "Codes are six characters and case does not matter. Ask for it again, or make one from any profile with published runs.", { path: "/p/" });

  let points = [];
  try {
    points = JSON.parse(row.curve);
  } catch {
    points = [];
  }
  const driver = await profileRow(env, row.name);
  const shown = (driver && driver.display) || row.name;
  const length = points.reduce((max, p) => Math.max(max, Number(p && p.d) || 0), 0);
  const map = mapName(row.map);

  const body = `
<article class="runpage">
  <header class="runhead">
    <h1 class="runpage__peak num">${compact(row.best)}<small> points to beat</small></h1>
    <p class="runpage__where">${esc(map)}${row.car ? `, in the ${esc(carLabel(row.car))}` : ""}</p>
    <div class="who">${avatar(driver && driver.pfp, shown, 44)}
      <p>Set by <a href="/u/${encodeURIComponent(row.name)}">${esc(shown)}</a>${row.uses ? `<br><span class="hint">loaded ${num(row.uses)} time${Number(row.uses) === 1 ? "" : "s"}</span>` : ""}</p></div>
  </header>

  <section class="pacebox" aria-labelledby="code-h">
    <div><h2 id="code-h">Pace code</h2>
    <p class="pacecode num">${esc(code)}</p></div>
    <div><p>With your name linked, open Publishing in the overlay, paste this and press <b>${ui.follow}</b>. You then
    race this line instead of your own best.</p>
    <p class="pacebox__actions js-only"><button class="btn" type="button" data-copy="${esc(code)}" data-copy-done="Copied">Copy code</button>
      <button class="btn btn--ghost" type="button" data-copy="${ORIGIN}/p/${esc(code)}" data-copy-done="Copied">Copy link</button></p></div>
  </section>

  ${curvePlot(points, { label: "The line to beat, score against distance" }) || `<p class="hint">This pace has no curve points.</p>`}
  <dl class="statgrid statgrid--3">
    <div class="stat"><dt class="stat__label">Points per second</dt><dd class="stat__value num">${compact(row.time ? Math.round(row.best / row.time) : 0)}</dd></div>
    <div class="stat"><dt class="stat__label">Distance</dt><dd class="stat__value num">${length ? esc(km(length)) : "unknown"}</dd></div>
    <div class="stat"><dt class="stat__label">Time</dt><dd class="stat__value num">${esc(clock(row.time))}</dd></div>
  </dl>
</article>`;

  return html(
    layout(`Pace ${code}`, body, {
      accent: driver ? driver.accent : 343,
      path: `/p/${code}`,
      description: `Race ${shown}'s ${map} line: ${compact(row.best)} points. Paste code ${code} into Outpace.`,
    })
  );
}
