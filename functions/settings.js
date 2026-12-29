import { esc, layout, redirect } from "./_lib/html.js";
import { stats, sameOrigin } from "./_lib/db.js";

function form(user, message = "") {
  return `
${message ? `<p class="chip chip--good">${esc(message)}</p>` : ""}
<form class="filters formstack" method="post" style="max-width:560px">
  <label class="field"><span>Display name</span>
    <input name="name" required maxlength="40" value="${esc(user.name)}"></label>
  <label class="field"><span>Callsign</span>
    <input name="callsign" maxlength="24" value="${esc(user.callsign)}" placeholder="SLIPSTREAM"></label>
  <label class="field"><span>Bio</span>
    <input name="bio" maxlength="240" value="${esc(user.bio)}" placeholder="Highway runs, clean lines."></label>
  <label class="field"><span>Accent hue (0–359)</span>
    <input name="accent" type="number" min="0" max="359" value="${Number(user.accent)}"></label>
  <label class="field"><span>Visibility</span>
    <select name="public">
      <option value="1"${user.public ? " selected" : ""}>Listed — shows on the feed and in search</option>
      <option value="0"${user.public ? "" : " selected"}>Unlisted — only people with the link</option>
    </select></label>
  <div class="filters__foot">
    <span class="hint">Profile: <a href="/u/${esc(user.handle)}">/u/${esc(user.handle)}</a></span>
    <button class="btn" type="submit">Save</button>
  </div>
</form>`;
}

export async function onRequestGet({ data, env }) {
  if (!data.user) return redirect("/login");
  const welcome = new URL(data.path || "/", "https://x");
  const totals = await stats(env, data.user.id);
  const device = await env.DB.prepare(`SELECT COUNT(*) AS n FROM devices WHERE user_id = ?`).bind(data.user.id).first();
  const paired = (device && device.n) > 0;

  return new Response(
    layout(
      data.user,
      "Settings",
      `<header class="pagehead"><p class="kicker">Account</p><h1>Settings</h1>
        <p class="pagehead__note">${esc(data.user.handle)} · ${totals.runs} runs · ${
        paired ? "overlay paired" : "overlay not paired"
      }</p></header>
      ${welcome ? "" : ""}
      ${form(data.user)}
      <section class="section">
        <div class="section__head"><h2 class="section__title">This browser</h2></div>
        <form method="post" action="/logout"><button class="btn btn--ghost btn--sm" type="submit">Sign out</button></form>
      </section>`,
      { accent: data.user.accent }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return redirect("/login");
  if (!sameOrigin(request)) return redirect("/settings");
  const body = Object.fromEntries((await request.formData()).entries());

  const name = String(body.name || "").trim().slice(0, 40) || data.user.name;
  const callsign = String(body.callsign || "").trim().toUpperCase().slice(0, 24);
  const bio = String(body.bio || "").trim().slice(0, 240);
  const accent = Math.max(0, Math.min(359, Number(body.accent) || data.user.accent));
  const isPublic = String(body.public) === "1" ? 1 : 0;

  await env.DB.prepare(`UPDATE users SET name = ?, callsign = ?, bio = ?, accent = ?, public = ? WHERE id = ?`)
    .bind(name, callsign, bio, accent, isPublic, data.user.id)
    .run();

  const updated = { ...data.user, name, callsign, bio, accent, public: isPublic };
  return new Response(
    layout(data.user, "Settings", `<header class="pagehead"><h1>Settings</h1></header>${form(updated, "Saved.")}`, {
      accent,
    }),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
