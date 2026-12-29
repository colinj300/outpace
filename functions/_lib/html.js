// Server-rendered pages. Same classes as the static site.

import { mapName, rankTone, teamMembers } from "./nohesi.js";

let STAMP = "dev";

export function setStamp(value) {
  if (value) STAMP = String(value).slice(0, 12);
}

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
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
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

export function dateLabel(ts) {
  const d = new Date(typeof ts === "string" && ts.length > 12 ? ts : Number(ts));
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function timeLabel(ts) {
  const d = new Date(Number(ts));
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function titleCase(value) {
  return String(value || "").replace(/[_-]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Car ids are content-manager slugs. Strip the pack prefixes, expand the common
// abbreviations, drop the trim noise: "Volkswagen Golf R".
const CAR_FIX = [
  [/^nohesituned_/, ""],
  [/^nohesi_/, ""],
  [/^ks_/, ""],
  [/_mk\d+$/, ""],
  [/_r_(?=\w)/, " "],
  [/\bvolkswagen\b/i, "VW"],
  [/\bgolf\b/i, "Golf"],
  [/\bdodge_viper\b/i, "Viper"],
  [/\bnissan_gtr\b/i, "GT-R"],
  [/\bporsche_911\b/i, "911"],
  [/\bchevrolet_corvette\b/i, "Corvette"],
  [/\btoyota_supra\b/i, "Supra"],
  [/\bhonda_s2000\b/i, "S2000"],
  [/\bbmw_m\d\b/i, (m) => m[0].toUpperCase()],
  [/\bbmw\b/i, "BMW"],
  [/\baudi_rs(\d)\b/i, (m) => `RS${m[1]}`],
];

export function carLabel(id) {
  let value = String(id || "");
  for (const [pattern, replacement] of CAR_FIX) {
    value = typeof replacement === "function" ? value.replace(pattern, replacement) : value.replace(pattern, replacement);
  }
  value = value.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  return value.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function rankPill(rankName, tier) {
  if (!rankName) return "";
  const colour = rankTone(rankName);
  return `<span class="rank" style="--rank:${colour}">${esc(rankName)}${
    tier ? `<b>${esc(tier)}</b>` : ""
  }</span>`;
}

const NAV = [
  ["/", "Home"],
  ["/rankings", "Rankings"],
  ["/feed", "Published"],
  ["/start", "Get it"],
];

export function layout(title, body, { description = "", accent = 343 } = {}) {
  const full = title ? `${esc(title)} · Outpace` : "Outpace · pace against your best";
  const nav = NAV.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title>
<meta name="description" content="${esc(description || "Live No Hesi score against your personal best.")}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="hsl(${accent} 40% 7%)">
<meta property="og:site_name" content="Outpace">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${esc(description || "Live No Hesi score against your personal best.")}">
<link rel="stylesheet" href="/assets/style.css?v=${STAMP}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="/assets/app.js?v=${STAMP}" defer></script>
</head>
<body style="--hue:${Number(accent) || 158}">
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"><span></span></div>
<header class="topbar">
  <a class="brand" href="/"><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav" aria-label="Main">${nav}</nav>
</header>
<main id="main">${body}</main>
<footer class="footer">
  <p>Runs come from the Outpace overlay. Scores and ranks read from the No Hesi leaderboard.</p>
  <p class="footer__meta">outpace.rip</p>
</footer>
</body>
</html>`;
}

export function avatar(pfp, name, size = 64) {
  const initial = esc((name || "?").slice(0, 1).toUpperCase());
  const style = `--size:${size}px`;
  if (pfp) {
    return `<span class="avatar avatar--photo" style="${style}"><img src="${esc(pfp)}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>`;
  }
  return `<span class="avatar" style="${style}" aria-hidden="true"><span>${initial}</span></span>`;
}

export function scoreRow(row, { place = 0, top = 1, showMap = true } = {}) {
  const share = Math.max(2, Math.round((row.score / Math.max(1, top)) * 100));
  const partners = (row.team || teamMembers(row)).filter((m) => m.name && m.name !== row.name);
  const team = partners.length
    ? `<span class="lbrow__team">TEAM${
        partners
          .map(
            (m) => ` <a href="/u/${encodeURIComponent(m.name)}">${esc(m.name)}</a>`
          )
          .join("")
      }</span>`
    : "";
  return `<li class="lbrow" style="--rank:${rankTone(row.rankName)}">
  <span class="lbrow__pos"><b>${place || row.position}</b><small>#${num(row.position)}</small></span>
  <div class="lbrow__who">
    <a class="lbrow__face" href="/u/${encodeURIComponent(row.name)}">${avatar(row.pfp, row.name, 34)}</a>
    <span class="lbrow__meta">
      <a class="lbrow__name" href="/u/${encodeURIComponent(row.name)}">${esc(row.name)}</a>
      <span class="lbrow__car">${esc(carLabel(row.car))}${showMap ? ` · ${esc(mapName(row.map))}` : ""}${
        row.distance ? ` · ${num(row.distance)} km` : ""
      }</span>
      ${team}
      ${rankPill(row.rankName, row.tier)}
    </span>
  </div>
  <span class="lbrow__score">
    <span class="lbrow__bar" style="--w:${share}%"></span>
    <b>${compact(row.score)}</b>
  </span>
</li>`;
}

export function lbHead(labels = ["Rank", "Driver", "Score"]) {
  return `<div class="lbhead" aria-hidden="true">${labels.map((l) => `<span>${esc(l)}</span>`).join("")}</div>`;
}

export function runRow(run, name) {
  let tags = [];
  try {
    tags = JSON.parse(run.tags || "[]");
  } catch {
    tags = [];
  }
  return `<li class="runrow">
  <a class="runrow__main" href="/r/${esc(run.id)}">
    <span class="runrow__date">${esc(dateLabel(run.ts))}<span class="runrow__time">${esc(timeLabel(run.ts))}</span></span>
    <span class="runrow__where">
      <span class="runrow__car">${esc(carLabel(run.car))}</span>
      <span class="dot" aria-hidden="true"></span>
      <span class="runrow__track">${esc(mapName(run.track))}</span>
    </span>
    <span class="runrow__tags">${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</span>
  </a>
  <span class="runrow__nums">
    <a class="muted" style="font-size:11px" href="/u/${encodeURIComponent(run.name || name || "")}">@${esc(run.name || name || "")}</a>
    <span class="num runrow__peak">${num(run.peak)}</span>
    <span class="chip chip--mute runrow__session">${esc(run.session)}</span>
  </span>
</li>`;
}

export function spark(values, { height = 54, tone = "var(--accent)" } = {}) {
  const clean = values.filter((v) => Number.isFinite(v) && v >= 0);
  if (clean.length < 2) return "";
  const max = Math.max(...clean, 1);
  const min = Math.min(...clean, 0);
  const span = (max - min) || 1;
  const points = clean
    .map((v, i) => `${((i / (clean.length - 1)) * 100).toFixed(2)},${(38 - ((v - min) / span) * 34).toFixed(2)}`)
    .join(" ");
  return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" height="${height}"
    role="img" aria-label="Score trend over recent runs">
    <polygon fill="${tone}" opacity="0.14" points="0,40 ${points} 100,40"/>
    <polyline fill="none" stroke="${tone}" stroke-width="1.4" stroke-linejoin="round" points="${points}"/>
  </svg>`;
}

export function bars(pairs, { height = 96 } = {}) {
  const max = Math.max(1, ...pairs.map(([, v]) => v));
  const cols = pairs
    .map(
      ([label, value]) => `<div class="bars__col" title="${esc(label)}">
      <span class="bars__bar" style="--h:${Math.max(4, (value / max) * 100).toFixed(1)}%"></span>
      <span class="bars__cap">${esc(label)}</span></div>`
    )
    .join("");
  return `<div class="bars bars--labelled" style="height:${height}px">${cols}</div>`;
}

export function empty(title, body = "", action = "") {
  return `<div class="empty"><p class="empty__title">${esc(title)}</p>${
    body ? `<p class="empty__body">${esc(body)}</p>` : ""
  }${action}</div>`;
}

export function errorPage(status, title, message) {
  return new Response(
    layout(
      title,
      `<div class="notfound"><p class="notfound__code">${status}</p><h1 class="notfound__title">${esc(
        title
      )}</h1><p class="prose-lede">${esc(message)}</p>
      <p class="notfound__actions"><a class="btn" href="/">Home</a>
      <a class="btn btn--ghost" href="/rankings">Rankings</a></p></div>`
    ),
    { status, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export function html(body, status = 200) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

export function redirect(location) {
  return new Response(null, { status: 303, headers: { location } });
}
