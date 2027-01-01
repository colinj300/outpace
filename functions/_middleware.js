import { setStamp, errorPage } from "./_lib/html.js";
import { STAMP } from "./_lib/stamp.js";
import { underTest } from "./_lib/env.js";
import { later } from "./_lib/nohesi.js";

// script-src 'self' also keeps out the beacon Cloudflare likes to inject.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self' https://steamcommunity.com https://*.steampowered.com",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY = {
  "content-security-policy": CSP,
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), geolocation=(), microphone=()",
  "strict-transport-security": "max-age=31536000",
};

// Public pages look the same to everyone, so one build of each serves a whole
// location for half a minute. A deploy changes the stamp and so the key.
const SHARED = /^\/(|rankings|feed|start|u\/[^/]+|r\/[^/]+|p\/[^/]+)$/;

function cacheKey(request, env) {
  const url = new URL(request.url);
  if (request.method !== "GET" || !SHARED.test(url.pathname)) return null;
  if (underTest(env) && !request.headers.get("x-test-cache")) return null;
  // only what a page reads, so made-up queries cannot fill the cache
  const query = new URLSearchParams();
  if (url.pathname === "/rankings") for (const k of ["map", "page"]) if (url.searchParams.get(k)) query.set(k, url.searchParams.get(k).slice(0, 40));
  return new Request(`${url.origin}${url.pathname}?${query}&v=${STAMP}`);
}

// Static files that bypass functions get the same set from static/_headers.
export async function onRequest(context) {
  const { request } = context;
  const path = new URL(request.url).pathname;
  const api = path.startsWith("/api/");
  setStamp(STAMP);
  context.data.path = path;

  const key = cacheKey(request, context.env);
  if (key) {
    const held = await caches.default.match(key).catch(() => null);
    if (held) return held;
  }

  let response;
  try {
    response = await context.next();
  } catch (error) {
    console.error(`${request.method} ${path}:`, error && error.stack ? error.stack : error);
    response = api
      ? new Response(JSON.stringify({ error: "something broke on our side, try again", code: "server" }), {
          status: 500,
          headers: { "content-type": "application/json; charset=utf-8" },
        })
      : errorPage(500, "Something broke", "On our side, not yours. Try again in a minute.");
  }

  const isPage = (response.headers.get("content-type") || "").startsWith("text/html");
  if (api && isPage) {
    // no such endpoint: the overlay should get JSON, not the site's 404 page
    response = new Response(JSON.stringify({ error: "no such endpoint", code: "not_found" }), {
      status: request.method === "GET" ? 404 : 405,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }

  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY)) out.headers.set(name, value);
  if (api || path.startsWith("/verify")) {
    out.headers.set("cache-control", "no-store");
    out.headers.set("x-robots-tag", "noindex");
    // keeps the code out of other sites' logs, while the form still sends Origin
    if (!api) out.headers.set("referrer-policy", "same-origin");
  } else if (out.status >= 400) {
    out.headers.set("cache-control", "no-store");
  } else if (isPage) {
    // short, so a page opened twice is instant; a reload always asks again
    // a page that is still filling in says no-store itself
    if (!/no-store/.test(out.headers.get("cache-control") || "")) {
      out.headers.set("cache-control", "public, max-age=30");
      if (key && out.status === 200) later(caches.default.put(key, out.clone()));
    }
  }
  return out;
}
