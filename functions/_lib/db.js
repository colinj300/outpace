// Data access and shared validation. Everything is keyed on the No Hesi name.

import { sha256 } from "./auth.js";

export const NAME_RE = /^[a-z0-9_.\-]{1,32}$/i;

export function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(init.headers || {}),
    },
  });
}

export function fail(status, message, extra = {}, headers = {}) {
  return json({ error: message, ...extra }, { status, headers });
}

// 429 and 503 always say when to come back; the overlay obeys it.
export function slowDown(seconds = 30, message = "slow down a moment") {
  return fail(429, message, { code: "rate_limited" }, { "retry-after": String(seconds) });
}

export function unavailable(message = "the No Hesi leaderboard is not answering, try again shortly") {
  return fail(503, message, { code: "upstream" }, { "retry-after": "30" });
}

export const TOO_LARGE = "payload too large";

// Counted in bytes as they arrive, so a lying or missing length changes nothing.
export async function readBytes(request, limit) {
  if (Number(request.headers.get("content-length")) > limit) throw new Error(TOO_LARGE);
  if (!request.body) return new Uint8Array(0);
  const chunks = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw new Error(TOO_LARGE);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

export function parseBody(bytes) {
  const data = bytes.length ? JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) : {};
  if (!data || typeof data !== "object") throw new Error("not an object");
  return data;
}

export async function readJson(request, limit = 512 * 1024) {
  return parseBody(await readBytes(request, limit));
}

export function bearerToken(request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return /^op_[0-9a-f]{16,96}$/.test(token) ? token : "";
}

// The profile a token belongs to, plus install_id and install_verified.
export async function bearerProfile(request, env) {
  const token = bearerToken(request);
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT p.*, i.id AS install_id, i.verified AS install_verified, i.last_seen AS install_seen
       FROM installs i JOIN profiles p ON p.name = i.name WHERE i.token_hash = ?`
  )
    .bind(await sha256(token))
    .first();
  if (!row) return null;
  const now = Date.now();
  if (now - row.install_seen > 3_600_000) {
    await env.DB.prepare(`UPDATE installs SET last_seen = ? WHERE id = ?`).bind(now, row.install_id).run();
  }
  return row;
}

export const badToken = () => fail(401, "bad or missing token", { code: "bad_token" });

export async function profileRow(env, name) {
  return (await env.DB.prepare(`SELECT * FROM profiles WHERE name = ?`).bind(String(name).toLowerCase()).first()) || null;
}

// One statement, so two requests cannot both read the old count. Over the limit
// nothing matches the WHERE and nothing is written.
export async function rateLimit(env, key, limit, windowMs, cost = 1) {
  const now = Date.now();
  try {
    const row = await env.DB.prepare(
      `INSERT INTO limits (key, count, window_start) VALUES (?1, ?2, ?3)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN limits.window_start <= ?4 THEN ?2 ELSE limits.count + ?2 END,
         window_start = CASE WHEN limits.window_start <= ?4 THEN ?3 ELSE limits.window_start END
       WHERE limits.window_start <= ?4 OR limits.count + ?2 <= ?5
       RETURNING count`
    )
      .bind(key, cost, now, now - windowMs, limit)
      .first();
    return Boolean(row);
  } catch {
    return true; // no write allowance left: reads should still work
  }
}

// "4:203.0.113" or "6:2001:db8:1:2", the part that one household shares.
export function network(request) {
  const ip = String(request.headers.get("CF-Connecting-IP") || "").toLowerCase();
  const mapped = ip.match(/^(?:::ffff:)?(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/);
  if (mapped) return `4:${mapped[1]}`;
  if (!ip.includes(":")) return "";
  const [head, tail = ""] = ip.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail.split(":").filter(Boolean);
  const gap = ip.includes("::") ? Array(Math.max(0, 8 - left.length - right.length)).fill("0") : [];
  return `6:${[...left, ...gap, ...right].slice(0, 4).map((h) => h.replace(/^0+(?=.)/, "")).join(":")}`;
}

export function clientKey(request, bucket) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  return `${bucket}:${ip.includes(":") ? network(request) : ip}`;
}

export function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- runs ----

const ID_RE = /^[a-z0-9_\-]{1,64}$/i;

export function cleanRun(raw) {
  if (!raw || typeof raw !== "object") return null;
  const ts = Number(raw.ts);
  const peak = Number(raw.peak);
  const dist = Number(raw.dist);
  const time = Number(raw.time);
  if (!Number.isFinite(ts) || ts < 1_500_000_000_000 || ts > 4e12) return null;
  if (!Number.isFinite(peak) || peak <= 0 || peak > 5e12) return null;
  if (!Number.isFinite(dist) || dist <= 0 || dist > 500_000) return null;
  if (!Number.isFinite(time) || time <= 0 || time > 36_000) return null;
  if (!ID_RE.test(String(raw.car || "")) || !ID_RE.test(String(raw.track || ""))) return null;

  const points = [];
  if (Array.isArray(raw.curve)) {
    for (const point of raw.curve.slice(0, 600)) {
      const d = Number(point && point.d);
      const s = Number(point && point.s);
      if (!Number.isFinite(d) || !Number.isFinite(s) || d < 0 || s < 0) continue;
      const t = point.t == null ? NaN : Number(point.t);
      const clean = { d: Math.round(d), s: Math.round(s) };
      if (Number.isFinite(t) && t >= 0) clean.t = Math.round(t * 10) / 10;
      points.push(clean);
    }
  }

  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t) => typeof t === "string" && /^[a-z0-9\-]{1,24}$/.test(t)).slice(0, 6)
    : [];

  return {
    ts: Math.round(ts),
    car: String(raw.car).slice(0, 64),
    track: String(raw.track).slice(0, 64),
    peak: Math.round(peak),
    dist: Math.round(dist),
    time: Math.round(time),
    session: raw.session === "combo" ? "combo" : "clean",
    curve: JSON.stringify(points),
    tags: JSON.stringify(tags),
    note: String(raw.note || "").slice(0, 280),
  };
}

// One statement for the whole batch: D1 allows few queries per request. A run
// we already have (same name, ts and peak) is left alone, hidden or not.
export async function insertRuns(env, owner, runs, signed) {
  if (!runs.length) return [];
  const rows = runs.map((run) => ({ ...run, id: crypto.randomUUID().replace(/-/g, "").slice(0, 20) }));
  const { results } = await env.DB.prepare(
    `INSERT OR IGNORE INTO runs (id, name, ts, car, track, peak, dist, time, session, curve, tags, note, flags,
       signed, verified, install, created_at)
     SELECT value->>'id', ?2, value->>'ts', value->>'car', value->>'track', value->>'peak', value->>'dist',
       value->>'time', value->>'session', value->>'curve', value->>'tags', value->>'note', value->>'flags',
       ?3, ?4, ?5, ?6
       FROM json_each(?1) WHERE true
     RETURNING id, ts, peak`
  )
    .bind(JSON.stringify(rows), owner.name, signed ? 1 : 0, owner.install_verified ? 1 : 0, owner.install_id, Date.now())
    .all();
  return results || [];
}

const COLS = "id, name, ts, car, track, peak, dist, time, session, tags, note, signed, verified, flags, hidden";

// What strangers see: nothing flagged, hidden, or from a delisted profile.
const PUBLIC = "hidden = 0 AND flags = '[]'";

export function runFlags(run) {
  try {
    const list = JSON.parse((run && run.flags) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const isPublic = (run) => Boolean(run) && !run.hidden && !runFlags(run).length;

// A driver's own list: everything, for the profile to mark.
export async function recentRuns(env, name, limit = 40) {
  const { results } = await env.DB.prepare(`SELECT ${COLS} FROM runs WHERE name = ? ORDER BY ts DESC LIMIT ?`)
    .bind(name, limit)
    .all();
  return results || [];
}

export async function publicRuns(env, limit = 60) {
  const { results } = await env.DB.prepare(
    `SELECT ${COLS} FROM runs WHERE ${PUBLIC}
        AND NOT EXISTS (SELECT 1 FROM profiles p WHERE p.name = runs.name AND p.listed = 0)
      ORDER BY ts DESC LIMIT ?`
  )
    .bind(limit)
    .all();
  return results || [];
}

export async function runById(env, id) {
  return (await env.DB.prepare(`SELECT * FROM runs WHERE id = ?`).bind(String(id)).first()) || null;
}

export async function stats(env, name) {
  return env.DB.prepare(
    `SELECT COUNT(*) AS runs, COALESCE(SUM(dist), 0) AS dist, COALESCE(SUM(time), 0) AS time,
            COALESCE(MAX(CASE WHEN flags = '[]' THEN peak END), 0) AS best,
            COUNT(DISTINCT car) AS cars, COUNT(DISTINCT track) AS tracks
       FROM runs WHERE name = ? AND hidden = 0`
  )
    .bind(name)
    .first();
}

export async function bestCurve(env, name, track) {
  return (
    (await env.DB.prepare(
      `SELECT id, name, track, curve, peak, time, car FROM runs
        WHERE name = ? AND track = ? AND session = 'combo' AND ${PUBLIC}
        ORDER BY peak DESC LIMIT 1`
    )
      .bind(name, track)
      .first()) || null
  );
}

export function slug(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9_\-]+/g, "").slice(0, 20);
}
