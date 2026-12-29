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

export function fail(status, message, extra = {}) {
  return json({ error: message, ...extra }, { status });
}

export async function readJson(request, limit = 512 * 1024) {
  const text = await request.text();
  if (text.length > limit) throw new Error("payload too large");
  if (!text) return {};
  return JSON.parse(text);
}

export async function bearerProfile(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token.startsWith("op_")) return null;
  const row = await env.DB.prepare(
    `SELECT p.*, i.id AS install_id FROM installs i JOIN profiles p ON p.name = i.name
      WHERE i.token_hash = ?`
  )
    .bind(await sha256(token))
    .first();
  if (row) await env.DB.prepare(`UPDATE installs SET last_seen = ? WHERE id = ?`).bind(Date.now(), row.install_id).run();
  return row || null;
}

export async function profileRow(env, name) {
  return (await env.DB.prepare(`SELECT * FROM profiles WHERE name = ?`).bind(String(name).toLowerCase()).first()) || null;
}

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
  return `${bucket}:${request.headers.get("CF-Connecting-IP") || "local"}`;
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
  const ts = Number(raw.ts);
  const peak = Number(raw.peak);
  const dist = Number(raw.dist);
  const time = Number(raw.time);
  if (!Number.isFinite(ts) || ts < 1_500_000_000_000) return null;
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
      points.push({ d: Math.round(d), s: Math.round(s) });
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

export async function insertRun(env, name, run) {
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const result = await env.DB.prepare(
    `INSERT INTO runs (id, name, ts, car, track, peak, dist, time, session, curve, tags, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (name, ts, peak) DO NOTHING`
  )
    .bind(id, name, run.ts, run.car, run.track, run.peak, run.dist, run.time, run.session, run.curve, run.tags, run.note, Date.now())
    .run();
  return result.meta.changes > 0 ? id : null;
}

export async function recentRuns(env, name, limit = 40) {
  const { results } = await env.DB.prepare(
    `SELECT id, ts, car, track, peak, dist, time, session, tags, note FROM runs
      WHERE name = ? ORDER BY ts DESC LIMIT ?`
  )
    .bind(name, limit)
    .all();
  return results || [];
}

export async function runById(env, id) {
  return (await env.DB.prepare(`SELECT * FROM runs WHERE id = ?`).bind(id).first()) || null;
}

export async function stats(env, name) {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS runs, COALESCE(SUM(dist), 0) AS dist, COALESCE(SUM(time), 0) AS time,
            COALESCE(MAX(peak), 0) AS best, COUNT(DISTINCT car) AS cars, COUNT(DISTINCT track) AS tracks
       FROM runs WHERE name = ?`
  )
    .bind(name)
    .first();
  return row;
}

export async function bestCurve(env, name, track) {
  return (
    (await env.DB.prepare(
      `SELECT name, track, curve, peak, time, car FROM runs WHERE name = ? AND track = ? AND session = 'combo'
        ORDER BY peak DESC LIMIT 1`
    )
      .bind(name, track)
      .first()) || null
  );
}

export function slug(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9_\-]+/g, "").slice(0, 20);
}
