import { layout, html, runRow, empty } from "./_lib/html.js";

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare(
    `SELECT id, ts, car, track, peak, session, tags, name FROM runs ORDER BY ts DESC LIMIT 60`
  ).all();
  const rows = results || [];

  const body = `
<header class="pagehead">
  <p class="kicker">Published</p>
  <h1>Every run people have posted</h1>
  <p class="pagehead__note">Curves and splits only exist here, because the overlay recorded them.
  Leaderboard scores live under <a href="/rankings">Rankings</a>.</p>
</header>
${rows.length ? `<ul class="runlist">${rows.map((r) => runRow(r, r.name)).join("")}</ul>` : empty("Nothing published yet.", "Pair the overlay and finish a run.")}`;

  return html(layout("Published runs", body));
}
