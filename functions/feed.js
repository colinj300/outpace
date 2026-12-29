import { recentRuns, json } from "./_lib/db.js";
import { layout, esc, runRow, empty, num, km } from "./_lib/html.js";

export async function onRequestGet({ env, data }) {
  const url = new URL(data ? data.path || "/feed" : "/feed", "https://x");
  void url;
  const { results } = await env.DB.prepare(
    `SELECT r.id, r.ts, r.car, r.track, r.peak, r.dist, r.session, r.tags, u.handle, u.accent
       FROM runs r JOIN users u ON u.id = r.user_id
      WHERE u.public = 1 ORDER BY r.ts DESC LIMIT 60`
  ).all();
  const rows = results || [];
  const total = rows.reduce((sum, r) => sum + (r.dist || 0), 0);

  return new Response(
    layout(
      data.user,
      "Feed",
      `<header class="pagehead"><p class="kicker">Live</p><h1>Feed</h1>
        <p class="pagehead__note">Everything people have published, newest first.
        ${rows.length ? `${num(rows.length)} recent runs, ${km(total)}.` : ""}</p></header>
      <ul class="runlist">${rows.map((r) => runRow(r, { handle: r.handle })).join("")}</ul>
      ${rows.length ? "" : empty("The feed is empty.", "Once someone pairs the overlay it fills up.")}`
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export { json, recentRuns };
