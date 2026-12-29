import { userByHandle, stats, recentRuns, rateLimit, clientKey, readJson, fail, sameOrigin } from "../_lib/db.js";
import { layout, esc, num, km, clock, dateLabel, runRow, empty, errorPage } from "../_lib/html.js";

export async function onRequestGet({ env, params, data }) {
  const user = await userByHandle(env, params.handle);
  if (!user) return errorPage(data.user, 404, "No driver by that name", "Check the handle, or browse the feed.", data.user && data.user.accent);
  if (!user.public && (!data.user || data.user.id !== user.id)) {
    return errorPage(data.user, 403, "That profile is unlisted", "The owner has hidden it from public view.", user.accent);
  }

  const totals = await stats(env, user.id);
  const runs = await recentRuns(env, user.id, 40);
  const tiles = [
    ["Runs", num(totals.runs)],
    ["Distance", km(totals.dist)],
    ["Time", clock(totals.time)],
    ["Best", num(totals.best)],
    ["Cars", num(totals.cars)],
    ["Roads", num(totals.tracks)],
  ]
    .map(([label, value]) => `<div class="stat"><dt class="stat__label">${label}</dt><dd class="stat__value num">${value}</dd></div>`)
    .join("");

  return new Response(
    layout(
      data.user,
      user.name,
      `<header class="hero" data-reveal>
        <div class="hero__id">
          <span class="avatar" style="--size:88px" aria-hidden="true"><span>${esc(
            (user.name || user.handle).slice(0, 2).toUpperCase()
          )}</span></span>
          <div class="hero__names">
            <p class="kicker">${esc(user.callsign || "Driver")}</p>
            <h1 class="hero__name">${esc(user.name)}</h1>
            <p class="hero__call">@${esc(user.handle)}</p>
          </div>
        </div>
        ${user.bio ? `<p class="hero__bio">${esc(user.bio)}</p>` : ""}
        ${totals.runs ? `<p class="hero__since">${num(totals.runs)} runs since ${esc(dateLabel(user.created_at))}</p>` : ""}
      </header>
      <dl class="statgrid">${tiles}</dl>
      <section class="section">
        <div class="section__head"><h2 class="section__title">Runs</h2></div>
        <ul class="runlist">${runs.map((r) => runRow(r, {})).join("")}</ul>
        ${runs.length ? "" : empty("No runs published yet.")}
      </section>`,
      { accent: user.accent, description: `${user.name} (@${user.handle}) on Outpace.` }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

// Small JSON endpoint so the overlay can confirm a handle exists.
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!(await rateLimit(env, clientKey(request, "handlelookup"), 60, 60_000))) return fail(429, "slow down");
  const body = await readJson(request, 1024).catch(() => ({}));
  const user = await userByHandle(env, String(body.handle || ""));
  if (!user) return fail(404, "unknown handle");
  return json({ exists: true, handle: user.handle });
}
