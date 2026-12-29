// Server-rendered pages for the dynamic routes. Same classes as the static site.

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
  const d = new Date(Number(ts));
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function timeLabel(ts) {
  const d = new Date(Number(ts));
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function titleCase(value) {
  return String(value || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const NAV = [
  ["/", "Dashboard"],
  ["/feed", "Feed"],
];

function navHtml(user) {
  const links = [...NAV];
  if (user) links.push(["/pair", "Pair a device"], ["/settings", "Settings"]);
  const items = links
    .map(([href, label]) => `<a href="${href}">${esc(label)}</a>`)
    .join("");
  const right = user
    ? `<a href="/u/${esc(user.handle)}" class="topbar__handle">@${esc(user.handle)}</a>`
    : `<a href="/join" class="btn btn--sm">Create an account</a>`;
  return `<header class="topbar">
  <a class="brand" href="/"><span class="brand__mark" aria-hidden="true"></span>Outpace</a>
  <nav class="nav" aria-label="Main">${items}</nav>
  ${right}
</header>`;
}

export function layout(user, title, body, { description = "", accent = 158, wide = false } = {}) {
  const full = title ? `${esc(title)} · Outpace` : "Outpace";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${full}</title>
<meta name="description" content="${esc(description || "An Outpace stats scrapbook.")}">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="hsl(${accent} 40% 7%)">
<meta property="og:site_name" content="Outpace">
<meta property="og:title" content="${full}">
<meta property="og:description" content="${esc(description || "An Outpace stats scrapbook.")}">
<link rel="stylesheet" href="/assets/style.css">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="/assets/app.js" defer></script>
</head>
<body style="--hue:${Number(accent) || 158}">
<a class="skip" href="#main">Skip to content</a>
<div class="progress" aria-hidden="true"><span></span></div>
${navHtml(user)}
<main id="main">${body}</main>
<footer class="footer">
  <p>Runs come from the Outpace overlay. No trackers, no analytics.</p>
  <p class="footer__meta">outpace.rip</p>
</footer>
</body>
</html>`;
}

export function runRow(run, { handle }) {
  const tags = (() => {
    try {
      return JSON.parse(run.tags || "[]");
    } catch {
      return [];
    }
  })();
  const tagHtml = tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("");
  return `<li class="runrow">
  <a class="runrow__main" href="/r/${esc(run.id)}">
    <span class="runrow__date">${esc(dateLabel(run.ts))}<span class="runrow__time">${esc(timeLabel(run.ts))}</span></span>
    <span class="runrow__where">
      <span class="runrow__car">${esc(titleCase(run.car))}</span>
      <span class="dot" aria-hidden="true"></span>
      <span class="runrow__track">${esc(titleCase(run.track))}</span>
    </span>
    <span class="runrow__tags">${tagHtml}</span>
  </a>
  <span class="runrow__nums">
    <span class="num runrow__peak">${num(run.peak)}</span>
    <span class="chip chip--mute runrow__session">${esc(run.session)}</span>
    ${handle ? `<span class="muted" style="font-size:11px">@${esc(handle)}</span>` : ""}
  </span>
</li>`;
}

export function empty(title, body = "", action = "") {
  return `<div class="empty"><p class="empty__title">${esc(title)}</p>${
    body ? `<p class="empty__body">${esc(body)}</p>` : ""
  }${action}</div>`;
}

export function errorPage(user, status, title, message, accent) {
  return new Response(
    layout(
      user,
      title,
      `<div class="notfound"><p class="notfound__code">${status}</p><h1 class="notfound__title">${esc(
        title
      )}</h1><p class="prose-lede">${esc(message)}</p>
      <p class="notfound__actions"><a class="btn" href="/">Back to the dashboard</a>
      <a class="btn btn--ghost" href="/feed">Browse the feed</a></p></div>`,
      { accent }
    ),
    { status, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export function redirect(location, headers = {}) {
  return new Response(null, { status: 303, headers: { location, ...headers } });
}
