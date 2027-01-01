// Server-rendered pages. Same classes as the static site.

import { mapName, rankTone, teamMembers } from "./nohesi.js";
import { runFlags } from "./db.js";

let STAMP = "dev";

export function setStamp(value) {
  if (value) STAMP = String(value).slice(0, 12);
}

// Words on the overlay's own buttons (app/Outpace/Outpace.lua). The site quotes
// them, so a change there is one edit here.
export const OVERLAY = {
  noAuto: "Turn off auto-link",
  open: "Link to outpace.rip",
  link: "Link this name",
  pause: "Pause publishing",
  forget: "Forget this name",
  follow: "Follow that pace",
  verify: "Verify with Steam",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function num(value) {
  return Number(value || 0).toLocaleString("en-GB");
}

export function compact(value) {
  const n = Number(value || 0);
  if (n >= 999.995e9) return `${(n / 1e12).toFixed(2)}T`;
  if (n >= 999.995e6) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 999.95e3) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e4) return `${(n / 1e3).toFixed(1)}K`;
  return num(n);
}

export function km(metres) {
  return `${(Number(metres || 0) / 1000).toFixed(2)} km`;
}

export function clock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// Workers run in UTC and the reader may not, so dates are spelled in UTC and
// times say so.
function toDate(ts) {
  return new Date(typeof ts === "string" && ts.length > 12 && !/^\d+$/.test(ts) ? ts : Number(ts));
}

export function dateLabel(ts) {
  const d = toDate(ts);
  if (!ts || Number.isNaN(d.getTime())) return "";
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function shortDate(ts) {
  const d = toDate(ts);
  return Number.isNaN(d.getTime()) ? "" : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function timeLabel(ts) {
  const d = toDate(ts);
  if (!ts || Number.isNaN(d.getTime())) return "";
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}

export function when(ts, { time = false, cls = "" } = {}) {
  const d = toDate(ts);
  if (!ts || Number.isNaN(d.getTime())) return "";
  return `<time${cls ? ` class="${cls}"` : ""} datetime="${d.toISOString()}">${dateLabel(ts)}${
    time ? ` <span class="when__time">${timeLabel(ts)}</span>` : ""
  }</time>`;
}

export function titleCase(value) {
  return String(value || "").replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Car ids are content-manager slugs. Strip the pack prefixes and the trailing
// generation, then spell makers and chassis codes properly: "BMW M4 G82".
const CAR_WORD = {
  bmw: "BMW", amg: "AMG", gt: "GT", gts: "GTS", gti: "GTI", gtr: "GT-R", rs: "RS", vw: "VW", srt: "SRT",
  sti: "STI", wrx: "WRX", nsx: "NSX", lfa: "LFA", mclaren: "McLaren", jdm: "JDM", rx7: "RX-7", rx8: "RX-8",
};

export function carLabel(id) {
  return String(id || "")
    .replace(/^(?:(?:nohesituned|nohesi|ks)_)+/i, "")
    .replace(/_mk\d+$/i, "")
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => {
      const key = word.toLowerCase();
      if (CAR_WORD[key]) return CAR_WORD[key];
      if (/^[a-z]{1,3}\d+[a-z]{0,2}$/.test(key) && !key.startsWith("mk")) return key.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function rankPill(rankName, tier) {
  if (!rankName) return "";
  return `<span class="rank" style="--rank:${rankTone(rankName)}">${esc(rankName)}${
    tier ? ` <b>${esc(tier)}</b>` : ""
  }</span>`;
}

// "top 0.02%", from the position when we have it.
export function standing(position, total) {
  const share = position && total ? (position / total) * 100 : 0;
  if (!share) return "";
  return `top ${share < 0.01 ? "0.01" : share < 1 ? share.toFixed(2) : share < 10 ? share.toFixed(1) : Math.ceil(share)}%`;
}

export const verifiedBadge = `<span class="verified"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>Steam verified</span>`;

export const ORIGIN = "https://outpace.rip";
const DESCRIPTION = "A live overlay for No Hesi in Assetto Corsa. Race your own best, see every split, share the line.";

const NAV = [
  ["/rankings", "Rankings", /^\/(rankings|u\/|find)/],
  ["/feed", "Published", /^\/(feed|r\/|p\/)/],
  ["/start", "Get it", /^\/(start|verify)/],
];

export function layout(title, body, { description = "", path = "", noindex = false } = {}) {
  const full = title ? `${esc(title)} · Outpace` : "Outpace · live pace for No Hesi";
  const about = esc(description || DESCRIPTION);
  // exact page: "page"; somewhere inside the section: "true"
  const nav = NAV.map(([href, label, within]) => {
    const here = path.split("?")[0];
    const current = here === href ? ' aria-current="page"' : within.test(here) ? ' aria-current="true"' : "";
    return `<a href="${href}"${current}>${esc(label)}</a>`;
  }).join("");
  const url = path ? esc(ORIGIN + path) : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${full}</title>
<meta name="description" content="${about}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#0e0e17">
${noindex || !url ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">`}
<meta property="og:site_name" content="Outpace">
<meta property="og:type" content="website">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="${ORIGIN}/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A live score curve running ahead of a dashed reference line">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css?v=${STAMP}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="/assets/app.js?v=${STAMP}" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="topbar">
  <a class="brand" href="/"${path === "/" ? ' aria-current="page"' : ""}><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav" aria-label="Main">${nav}</nav>
</header>
<main id="main" tabindex="-1">${body}</main>
<footer class="footer">
  <p>Scores and ranks are read from the No Hesi leaderboard. Curves come from the overlay. Not affiliated with No Hesi.</p>
  <p class="footer__meta">outpace.rip</p>
</footer>
</body>
</html>`;
}

// Square, sized by attribute and CSS, so a slow picture never moves the row.
export function avatar(pfp, name, size = 64) {
  const src = /^https:\/\//.test(String(pfp || "")) ? String(pfp) : "";
  return `<span class="avatar${src ? " avatar--photo" : ""}" style="--size:${size}px" aria-hidden="true"><span>${esc(
    (name || "?").slice(0, 1).toUpperCase()
  )}</span>${
    src ? `<img src="${esc(src)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""
  }</span>`;
}

const driverHref = (name) => `/u/${encodeURIComponent(name)}`;

export function findForm({ value = "", label = "Find a driver", id = "find" } = {}) {
  return `<form class="find" action="/find" method="get" role="search">
  <label for="${id}">${esc(label)}</label>
  <span class="find__row"><input id="${id}" name="name" type="search" value="${esc(value)}" maxlength="33" required
    autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="No Hesi name">
  <button class="btn btn--ghost" type="submit">Open profile</button></span>
</form>`;
}

// A best set in the last day, and not a clock that runs ahead of ours.
const DAY = 86_400_000;
const isFresh = (ts) => {
  const age = Date.now() - toDate(ts).getTime();
  return age > -DAY / 24 && age < DAY;
};

export function scoreRow(row, { place = 0, top = 1, showMap = true } = {}) {
  const share = Math.max(2, Math.round((row.score / Math.max(1, top)) * 100));
  const partners = (row.team || teamMembers(row)).filter((m) => m.name && m.name !== row.name);
  const team = partners.length
    ? `<span class="lbrow__team">with ${partners.map((m) => `<a href="${driverHref(m.name)}">${esc(m.name)}</a>`).join(", ")}</span>`
    : "";
  const shown = place || row.position;
  const fresh = isFresh(row.created);
  const drive = [row.distance ? `${num(row.distance)} km` : "", row.speed ? `${num(Math.round(row.speed))} km/h` : ""];
  return `<li class="lbrow${fresh ? " lbrow--fresh" : ""}" style="--rank:${rankTone(row.rankName)}">
  <span class="lbrow__pos"><b>${num(shown)}</b>${
    row.position && row.position !== shown ? `<small>#${num(row.position)}</small>` : ""
  }</span>
  <div class="lbrow__who">
    ${avatar(row.pfp, row.name, 36)}
    <span class="lbrow__meta">
      <a class="lbrow__name" href="${driverHref(row.name)}" title="${esc(row.name)}">${esc(row.name)}</a>
      <span class="lbrow__car" title="${esc(carLabel(row.car))}">${esc([carLabel(row.car), showMap ? mapName(row.map) : ""].filter(Boolean).join(", "))}</span>
      ${fresh ? '<span class="lbrow__new">New best</span>' : ""}${team}
    </span>
  </div>
  <span class="lbrow__tier">${rankPill(row.rankName, row.tier)}</span>
  <span class="lbrow__drive">${drive.filter(Boolean).map((d) => `<span>${d}</span>`).join("")}</span>
  <span class="lbrow__score"><b>${compact(row.score)}</b>
    <span class="lbrow__bar" style="--w:${share}%" aria-hidden="true"></span></span>
</li>`;
}

// "5th"
export function ordinal(n) {
  const v = Number(n) || 0;
  const t = v % 100;
  return `${num(v)}${t > 10 && t < 14 ? "th" : ["th", "st", "nd", "rd"][v % 10] || "th"}`;
}

export function lbHead() {
  return `<div class="lbhead" aria-hidden="true"><span>Place</span><span>Driver</span><span>Tier</span><span>Drive</span><span>Score</span></div>`;
}

// When the board is down we serve the last copy, and say how old it is.
export function staleNote(result) {
  if (!result || !result.stale || (result.fetchedAt && Date.now() - result.fetchedAt < 3_600_000)) return "";
  return `<p class="hint hint--stale">No Hesi is not answering. These are its scores${
    result.fetchedAt ? ` as of ${when(result.fetchedAt, { time: true })}` : " from a little earlier"
  }.</p>`;
}

// `owner` is the driver's own page: no name needed, and held-back runs say so.
export function runRow(run, name, { owner = false } = {}) {
  let tags = [];
  try {
    tags = JSON.parse(run.tags || "[]");
  } catch {
    tags = [];
  }
  const who = run.name || name || "";
  const flags = owner ? runFlags(run) : [];
  const held = owner && (flags.length > 0 || Number(run.hidden) > 0);
  const list = Array.isArray(tags) ? tags : [];
  return `<li class="posted">
  ${when(run.ts, { time: true, cls: "posted__when" })}
  <p class="posted__what"><a href="/r/${esc(run.id)}">${esc(carLabel(run.car))}</a> <span>${esc(mapName(run.track))}</span></p>
  <p class="posted__who">${owner || !who ? "" : `<a href="${driverHref(who)}" title="${esc(who)}">${esc(who)}</a>`}${
    held ? `<span class="flag flag--warn">${Number(run.hidden) > 0 ? "hidden" : "held for a check"}</span>` : ""
  }</p>
  <p class="posted__tags">${[run.session, ...list].filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</p>
  <b class="posted__peak num">${num(run.peak)}</b>
</li>`;
}

export function empty(title, body = "", action = "") {
  return `<div class="empty"><p class="empty__title">${esc(title)}</p>${
    body ? `<p class="empty__body">${esc(body)}</p>` : ""
  }${action}</div>`;
}

const pageHeaders = { "content-type": "text/html; charset=utf-8" };

export function errorPage(status, title, message, { find = false, value = "", path = "" } = {}) {
  return new Response(
    layout(
      title,
      `<div class="notfound"><p class="notfound__code" aria-hidden="true">${esc(status)}</p>
      <h1 class="notfound__title">${esc(title)}</h1><p class="prose-lede">${esc(message)}</p>
      ${find ? findForm({ value, label: "Try another name" }) : ""}
      <p class="notfound__actions"><a class="btn${find ? " btn--ghost" : ""}" href="/rankings">Open the rankings</a>
      <a class="btn btn--ghost" href="/">Go to the front page</a></p></div>`,
      { noindex: true, path }
    ),
    { status, headers: pageHeaders }
  );
}

// Steam verification. One page per outcome; the wording lives here, the
// decision lives in verify.js.
const VERIFY = {
  ask: [200, "Prove it is you", ""],
  done: [200, "Verified", "This name is now tied to your Steam account. Go back to the game: Outpace picks it up within a minute."],
  mismatch: [403, "That is a different driver", "The Steam account you signed in with is not the one behind this name on the leaderboard. Sign in to the right account in Steam, then start again from Outpace."],
  expired: [410, "This link has run out", `Verification links last 15 minutes. Press ${OVERLAY.verify} in Outpace for a new one.`],
  used: [410, "This link was already used", `Each link works once. If the overlay still says unverified, press ${OVERLAY.verify} in Outpace for a new one.`],
  cancelled: [200, "Nothing changed", "You left Steam before signing in. Open the link from Outpace again when you are ready."],
  error: [502, "Not linked", "The sign-in could not be checked. Nothing changed; try again in a minute."],
};

export function verifyPage({
  state = "error", name = "", display = "", action = "", fields = {}, message = "", status = 0, pc = "", warn = "", others = 0,
} = {}) {
  const [code, title, copy] = VERIFY[state] || VERIFY.error;
  const who = display || name;
  const body =
    state === "ask"
      ? `<header class="pagehead"><h1>${esc(title)}</h1>
  <p class="pagehead__note">${message ? esc(message) : `Signing in links <b>${esc(who)}</b> to the PC that asked for this page. After that, only PCs you have signed in on can publish under the name.`}</p></header>
<form class="verifybox" action="${esc(action)}" method="post">
  ${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("")}
  ${pc ? `<p class="verifybox__pc"><span>Asked for by</span> <b>${esc(pc)}</b></p>` : ""}
  ${
    warn
      ? `<p class="verifybox__warn" role="alert">${esc(warn)}</p>
  <label class="check"><input type="checkbox" name="sure" value="1" required> <span>I pressed ${OVERLAY.verify} in Outpace on this PC just now</span></label>`
      : ""
  }
  ${
    Number(others) > 0
      ? `<label class="check"><input type="checkbox" name="unlink" value="1"> <span>Unlink the other ${Number(others) === 1 ? "PC" : `${num(others)} PCs`} verified under this name</span></label>`
      : ""
  }
  <p><b>Did somebody send you this link? Close it.</b> It would give their PC your name.</p>
  <button class="btn" type="submit">Sign in through Steam</button>
  <p class="hint">Steam asks for your password on its own site. Outpace only receives your public Steam ID and compares it
  with the one the leaderboard lists for this name.</p>
</form>`
    : `<div class="notfound"><h1 class="notfound__title">${esc(title)}</h1>
  ${state === "done" ? verifiedBadge : ""}
  <p class="prose-lede">${esc(message || copy)}</p>
  <p class="notfound__actions">${
    state === "done" && name
      ? `<a class="btn" href="${driverHref(name)}">See your profile</a>`
      : `<a class="btn btn--ghost" href="/start#verify">How verifying works</a>`
  }</p></div>`;
  return new Response(layout(state === "ask" ? "Verify your name" : title, body, { noindex: true, path: "/verify" }), {
    status: status || code,
    headers: { ...pageHeaders, "cache-control": "no-store" },
  });
}

export function html(body, status = 200, headers = {}) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
}

export function redirect(location) {
  return new Response(null, { status: 303, headers: { location } });
}
