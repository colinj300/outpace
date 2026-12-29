import { stats, recentRuns } from "./_lib/db.js";
import { layout, esc, num, km, clock, runRow, empty } from "./_lib/html.js";

export async function onRequestGet({ env, data }) {
  const user = data.user;

  if (!user) {
    const { results } = await env.DB.prepare(
      `SELECT r.id, r.ts, r.car, r.track, r.peak, r.session, r.tags, u.handle
         FROM runs r JOIN users u ON u.id = r.user_id
        WHERE u.public = 1 ORDER BY r.ts DESC LIMIT 6`
    ).all();
    const latest = (results || []).map((r) => runRow(r, { handle: r.handle })).join("");
    return new Response(
      layout(
        null,
        "",
        `<section class="hero" data-reveal>
          <div class="kicker">Highway runs, kept</div>
          <h1 class="hero__name">Your best, on the record</h1>
          <p class="hero__bio">Outpace scores every run against your own best while you drive. This is where
          they pile up: splits, streaks, badges, the lot. Pair the overlay once and it publishes by itself.</p>
          <div class="hero__links">
            <a class="btn" href="/join">Create an account</a>
            <a class="btn btn--ghost" href="/feed">See what people are running</a>
          </div>
        </section>
        <section class="section">
          <div class="section__head"><h2 class="section__title">Latest runs</h2>
            <div class="section__meta"><a class="section__action" href="/feed">All of it</a></div></div>
          <ul class="runlist">${latest || ""}</ul>
          ${latest ? "" : empty("Nothing published yet.", "Yours could be first.")}
        </section>`,
        { description: "Live No Hesi score against your personal best, kept as a record." }
      ),
      { headers: { "content-type": "text/html; charset=utf-8" } }
    );
  }

  const totals = await stats(env, user.id);
  const runs = await recentRuns(env, user.id, 8);
  const device = await env.DB.prepare(`SELECT COUNT(*) AS n FROM devices WHERE user_id = ?`).bind(user.id).first();
  const paired = (device && device.n) > 0;

  const tiles = [
    ["Runs", num(totals.runs)],
    ["Distance", km(totals.dist)],
    ["Time", clock(totals.time)],
    ["Best", num(totals.best)],
  ]
    .map(
      ([label, value]) =>
        `<div class="stat"><dt class="stat__label">${label}</dt><dd class="stat__value num">${value}</dd></div>`
    )
    .join("");

  return new Response(
    layout(
      user,
      "Dashboard",
      `<header class="pagehead"><p class="kicker">Signed in as @${esc(user.handle)}</p>
        <h1>${esc(user.name)}</h1>
        <p class="pagehead__note">${
          paired
            ? "The overlay is paired. Runs publish themselves when they finish."
            : "Nothing is publishing yet — pair the overlay and runs will land here on their own."
        }</p>
        <p class="notfound__actions">
          <a class="btn" href="/pair">${paired ? "Add another device" : "Pair the overlay"}</a>
          <a class="btn btn--ghost" href="/u/${esc(user.handle)}">View public profile</a>
        </p>
      </header>
      <dl class="statgrid">${tiles}</dl>
      <section class="section">
        <div class="section__head"><h2 class="section__title">Recent runs</h2>
          <div class="section__meta"><a class="section__action" href="/u/${esc(user.handle)}">Everything</a></div></div>
        <ul class="runlist">${runs.map((r) => runRow(r, {})).join("")}</ul>
        ${runs.length ? "" : empty("No runs yet.", "Once the overlay is paired, finish a run and it appears here.")}
      </section>`,
      { accent: user.accent, description: `${user.name} on Outpace.` }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
