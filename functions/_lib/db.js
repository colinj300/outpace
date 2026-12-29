// Data access and shared validation. Every query names its columns explicitly.

import { sha256 } from "./auth.js";

export const HANDLE_RE = /^[a-z0-9_]{3,20}$/;
export const RESERVED = new Set([
  "api", "join", "login", "logout", "pair", "settings", "feed", "u", "r",
  "admin", "demo", "index", "runs", "garage", "tracks", "badges", "card", "about",
  "styleguide", "assets", "cards", "outpace", "new", "me",
]);

export function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(init.headers || {}) },
  });
}

export function fail(status, message, extra = {}) {
  return json({ error: message, ...extra }, { status });
}

export async function readJson(request, limit = 512 * 1024) {
  const text = await request.text();
  if (text.length > limit) throw new Error("payload too large");
  if (!text) return {};
  return JSON.parse(text);
}

export async function userBySession(env, sessionId) {
  if (!sessionId) return null;
  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`
  )
    .bind(sessionId, Date.now())
    .first();
  return row || null;
}

export async function userByHandle(env, handle) {
  return (
    (await env.DB.prepare(`SELECT * FROM users WHERE handle = ?`).bind(String(handle).toLowerCase()).first()) || null
  );
}

export async function userByToken(env, token) {
  if (!token || !token.startsWith("op_")) return null;
  const hash = await sha256(token);
  const row = await env.DB.prepare(
    `SELECT u.*, d.id AS device_id FROM devices d JOIN users u ON u.id = d.user_id WHERE d.token_hash = ?`
  )
    .bind(hash)
    .first();
  if (row) {
    await env.DB.prepare(`UPDATE devices SET last_seen = ? WHERE id = ?`).bind(Date.now(), row.device_id).run();
  }
  return row || null;
}

export async function bearerUser(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  return userByToken(env, token);
}

// Fixed-window counter. Generous by default; pairing is the tight one.
export async function rateLimit(env, key, limit, windowMs) {
  const now = Date.now();
  const row = await env.DB.prepare(`SELECT count, window_start FROM limits WHERE key = ?`).bind(key).first();
  if (!row || now - row.window_start > windowMs) {
    await env.DB.prepare(
      `INSERT INTO limits (key, count, window_start) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start`
    )
      .bind(key, now)
      .run();
    return true;
  }
  if (row.count >= limit) return false;
  await env.DB.prepare(`UPDATE limits SET count = count + 1 WHERE key = ?`).bind(key).run();
  return true;
}

export function clientKey(request, bucket) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  return `${bucket}:${ip}`;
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

const CAR_RE = /^[a-z0-9_\-]{1,64}$/i;
const TRACK_RE = /^[a-z0-9_\-]{1,64}$/i;

export function cleanRun(raw) {
  const ts = Number(raw.ts);
  const peak = Number(raw.peak);
  const dist = Number(raw.dist);
  const time = Number(raw.time);
  if (!Number.isFinite(ts) || ts < 1_500_000_000_000) return null;
  if (!Number.isFinite(peak) || peak <= 0 || peak > 5e9) return null;
  if (!Number.isFinite(dist) || dist <= 0 || dist > 500_000) return null;
  if (!Number.isFinite(time) || time <= 0 || time > 36_000) return null;
  if (!CAR_RE.test(String(raw.car || "")) || !TRACK_RE.test(String(raw.track || ""))) return null;

  const session = raw.session === "combo" ? "combo" : "clean";
  const curve = Array.isArray(raw.curve) ? raw.curve.slice(0, 600) : [];
  const points = [];
  for (const point of curve) {
    const d = Number(point && point.d);
    const s = Number(point && point.s);
    if (!Number.isFinite(d) || !Number.isFinite(s) || d < 0 || s < 0) continue;
    points.push({ d: Math.round(d), s: Math.round(s) });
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
    session,
    curve: JSON.stringify(points),
    tags: JSON.stringify(tags),
    note: String(raw.note || "").slice(0, 280),
  };
}

export async function insertRun(env, userId, run) {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const result = await env.DB.prepare(
    `INSERT INTO runs (id, user_id, ts, car, track, peak, dist, time, session, curve, tags, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, ts, peak) DO NOTHING`
  )
    .bind(id, userId, run.ts, run.car, run.track, run.peak, run.dist, run.time, run.session, run.curve, run.tags, run.note, Date.now())
    .run();
  return result.meta.changes > 0 ? id : null;
}

export async function recentRuns(env, userId, limit = 50) {
  const { results } = await env.DB.prepare(
    `SELECT id, ts, car, track, peak, dist, time, session, tags, note FROM runs
      WHERE user_id = ? ORDER BY ts DESC LIMIT ?`
  )
    .bind(userId, limit)
    .all();
  return results || [];
}

export async function runById(env, id) {
  return (await env.DB.prepare(`SELECT * FROM runs WHERE id = ?`).bind(id).first()) || null;
}

export async function stats(env, userId) {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS runs, COALESCE(SUM(dist), 0) AS dist, COALESCE(SUM(time), 0) AS time,
            COALESCE(MAX(peak), 0) AS best, COUNT(DISTINCT car) AS cars, COUNT(DISTINCT track) AS tracks,
            COALESCE(SUM(session = 'clean'), 0) AS clean
       FROM runs WHERE user_id = ?`
  )
    .bind(userId)
    .first();
  const days = await env.DB.prepare(
    `SELECT COUNT(DISTINCT date(ts / 1000, 'unixepoch')) AS days FROM runs WHERE user_id = ?`
  )
    .bind(userId)
    .first();
  return { ...row, days: days ? days.days : 0 };
}

export async function handleAvailable(env, handle) {
  if (!HANDLE_RE.test(handle) || RESERVED.has(handle)) return false;
  const taken = await env.DB.prepare(`SELECT 1 FROM users WHERE handle = ?`).bind(handle).first();
  return !taken;
}

export function slug(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9_]+/g, "").slice(0, 20);
}
