// Talk to the No Hesi leaderboard. Their API is public, unversioned and slow,
// so a page never waits on it when we already have an answer: fresh enough is
// served from D1, a little old is served while a refresh runs behind it, and
// only a true miss waits. Everything degrades to an empty result.

import { waitUntil } from "cloudflare:workers";
import { leaderboardBase } from "./env.js";

const TTL = 120_000; // no upstream call while a copy is younger than this
const SWR = 3_600_000; // up to here: serve at once, refresh behind it
const KEEP = 7 * 86_400_000; // older copies are pruned
const PATIENCE = 2_000; // older than SWR: wait this long before settling for the old copy
const TIMEOUT = 6_000;
const LEASE = 15_000; // one refresh per key at a time, and a back-off when it fails
const MISS_TTL = 60_000; // how long "no such driver" is remembered
const MAX_BODY = 1_500_000;
const NAME_RE = /^[a-z0-9_.\-]{1,32}$/i;

// Only maps that score count. Discovered from the board itself.
export const MAPS = [
  ["shuto_revival_project_beta", "Shutoko Revival"],
  ["nohesi_415", "No Hesi 415"],
  ["nohesi_110", "No Hesi 110"],
];

export function mapName(id) {
  const found = MAPS.find(([key]) => key === id);
  if (found) return found[1];
  return String(id || "").replace(/^nohesi_/, "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ------------------------------------------------------------- fetching ----

// Plain data kept per isolate. 404s live only here: storing them in D1 would
// let anyone spend the daily write allowance by asking for made-up names.
const misses = new Map();
const health = { failures: 0, openUntil: 0 };

export function later(promise) {
  const quiet = promise.catch(() => {});
  try {
    waitUntil(quiet);
  } catch {
    /* no request context: it still runs, just without the guarantee */
  }
  return quiet;
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// A 200 with the wrong shape (an error page, a proxy notice) is a failure.
function looksRight(path, data) {
  if (!data || typeof data !== "object") return false;
  if (path.startsWith("/scores?")) return Array.isArray(data.data);
  if (path.startsWith("/scores/")) return Boolean(data.nohesi_name);
  if (path.startsWith("/ranks/")) return Array.isArray(data.thresholds);
  return true;
}

// -> { ok, status, data }. ok means the leaderboard gave a real answer,
// including "no such driver".
async function ask(path, env) {
  if (Date.now() < health.openUntil) return { ok: false, status: 0, data: null };
  let status = 0;
  let body = "";
  try {
    const res = await fetch(leaderboardBase(env) + path, {
      headers: { accept: "application/json", "user-agent": "outpace.rip" },
      signal: AbortSignal.timeout(TIMEOUT),
      cf: { cacheTtlByStatus: { "200-299": 60, 404: 30, "500-599": 0 } },
    });
    status = res.status;
    body = await res.text();
  } catch {
    status = 0;
  }

  const data = status === 200 ? parse(body) : null;
  const good = status === 200 && looksRight(path, data);
  if (!good && status !== 404) {
    health.failures += 1;
    // after a run of failures, stop making every visitor wait out the timeout
    if (health.failures >= 4) health.openUntil = Date.now() + 10_000;
    return { ok: false, status: status === 200 ? 502 : status, data: null };
  }

  health.failures = 0;
  const now = Date.now();
  if (status === 404) {
    if (misses.size > 500) misses.clear();
    misses.set(path, now + MISS_TTL);
    later(env.DB.prepare(`DELETE FROM lb_cache WHERE key = ?`).bind(path).run());
  } else {
    misses.delete(path);
    later(keep(path, env, body, now));
    later(recordScores(env, path, data, now));
  }
  return { ok: true, status, data, fetchedAt: now };
}

async function keep(path, env, body, now) {
  if (body.length > MAX_BODY) return;
  await env.DB.prepare(
    `INSERT INTO lb_cache (key, body, status, fetched_at, refreshing) VALUES (?, ?, 200, ?, 0)
     ON CONFLICT(key) DO UPDATE SET body = excluded.body, status = 200, fetched_at = excluded.fetched_at, refreshing = 0`
  )
    .bind(path, body, now)
    .run();
  if (Math.random() < 0.02) await prune(env, now);
}

// Runs on roughly one stored answer in fifty.
export async function prune(env, now = Date.now()) {
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM lb_cache WHERE fetched_at < ?`).bind(now - KEEP),
    env.DB.prepare(`DELETE FROM limits WHERE window_start < ?`).bind(now - 86_400_000),
  ]);
}

// Only one visitor refreshes a key; the rest are served what we have.
async function lease(path, env, now) {
  try {
    const res = await env.DB.prepare(`UPDATE lb_cache SET refreshing = ?1 WHERE key = ?2 AND refreshing < ?3`)
      .bind(now, path, now - LEASE)
      .run();
    return res.meta.changes > 0;
  } catch {
    return false;
  }
}

// -> { status, data, ok, cached?, stale?, fetchedAt }. Pass ttl 0 to insist on
// an answer from now; an old copy is still the fallback.
export async function lb(path, env, ttl = TTL) {
  const now = Date.now();
  if (ttl > 0 && (misses.get(path) || 0) > now) return { status: 404, data: null, ok: true, cached: true };

  // the cache table is optional: a missing one must not break a page
  let hit = null;
  try {
    hit = await env.DB.prepare(`SELECT body, fetched_at FROM lb_cache WHERE key = ?`).bind(path).first();
  } catch {
    hit = null;
  }
  const data = hit ? parse(hit.body) : null;
  if (!data) return ask(path, env);

  const age = now - hit.fetched_at;
  const saved = { status: 200, data, ok: true, cached: true, fetchedAt: hit.fetched_at };
  if (age < ttl) return saved;
  saved.stale = true;

  if (ttl > 0 && !(await lease(path, env, now))) return saved;
  const refresh = ask(path, env);
  later(refresh);
  if (ttl > 0 && age < SWR) return saved;

  const wait = ttl > 0 ? PATIENCE : TIMEOUT;
  const fresh = await Promise.race([refresh, new Promise((done) => setTimeout(() => done(null), wait))]);
  return fresh && fresh.ok ? fresh : saved;
}

// -------------------------------------------------------------- history ----

// The board keeps one row per driver and map and has no history endpoint, so
// every new best we happen to see is written down here. A row we already have
// costs a read, not a write, unless it predates keeping the picture.
async function recordScores(env, path, data, now) {
  if (!path.startsWith("/scores")) return;
  const list = Array.isArray(data.data) ? data.data : [data];
  const rows = list
    .map(cleanScore)
    .filter((r) => r && r.name && r.map && r.score > 0)
    .map((r) => ({
      ...r,
      name: r.name.toLowerCase(),
      extra: {
        display: r.name, tyre: r.tyre, camera: r.camera, input: r.input, prox: r.prox, proxCombo: r.proxCombo,
        pfp: r.pfp, team: r.team, lives: r.lives, individual: r.individual, percentile: r.percentile, total: r.total,
        updated: r.updated,
      },
    }));
  if (!rows.length) return;
  await env.DB.prepare(
    `INSERT INTO scores (name, map, mode, score, car, speed, distance, time, passed, combo, position,
       rank_name, tier, created, extra, seen_at)
     SELECT value->>'name', value->>'map', value->>'mode', value->>'score', value->>'car', value->>'speed',
       value->>'distance', value->>'time', value->>'passed', value->>'combo', value->>'position',
       value->>'rankName', value->>'tier', value->>'created', value->'extra', ?2
       FROM json_each(?1) WHERE true
     ON CONFLICT (name, map, mode, score) DO UPDATE SET extra = excluded.extra
       WHERE scores.extra->>'pfp' IS NULL`
  )
    .bind(JSON.stringify(rows), now)
    .run();
}

export function fromSnapshot(row) {
  const extra = parse(row.extra) || {};
  return {
    ...cleanScore({}),
    ...extra,
    name: row.name,
    map: row.map,
    mode: row.mode,
    score: row.score,
    car: row.car,
    speed: row.speed,
    distance: row.distance,
    time: row.time,
    passed: row.passed,
    combo: row.combo,
    position: row.position,
    rankName: row.rank_name,
    tier: row.tier,
    created: row.created,
    team: Array.isArray(extra.team) ? extra.team : [],
    seenAt: row.seen_at,
  };
}

// Every best of this driver's we have seen, oldest first. `seed` is rows the
// caller has just fetched, so a first ever visit is not empty.
export async function playerHistory(env, name, { seed = [], limit = 200 } = {}) {
  const who = String(name).toLowerCase();
  let rows = [];
  try {
    const { results } = await env.DB.prepare(`SELECT * FROM scores WHERE name = ? ORDER BY seen_at DESC LIMIT ?`)
      .bind(who, limit)
      .all();
    rows = (results || []).map(fromSnapshot);
  } catch {
    rows = [];
  }
  const key = (r) => `${r.map}|${r.mode}|${r.score}`;
  const have = new Set(rows.map(key));
  for (const row of seed) {
    if (!row || row.name.toLowerCase() !== who || have.has(key(row))) continue;
    have.add(key(row));
    rows.push({ ...row, seenAt: Date.now() });
  }
  return rows.sort((a, b) => a.created.localeCompare(b.created) || a.seenAt - b.seenAt || a.score - b.score);
}

// Look a batch of drivers up on one map and write down what comes back. One
// query to note who was asked, one to store: no per-driver cache rows.
export async function probeScores(env, map, names) {
  const now = Date.now();
  const note = (list, at) =>
    env.DB.prepare(
      `INSERT INTO probes (map, name, checked_at) SELECT ?1, value, ?3 FROM json_each(?2) WHERE true
       ON CONFLICT(map, name) DO UPDATE SET checked_at = excluded.checked_at`
    )
      .bind(map, JSON.stringify(list), at)
      .run();
  await note(names, now); // first, so a second visitor does not ask the same
  const answers = await Promise.all(
    names.map(async (name) => {
      try {
        const res = await fetch(`${leaderboardBase(env)}/scores/${encodeURIComponent(name)}?map=${encodeURIComponent(map)}`, {
          headers: { accept: "application/json", "user-agent": "outpace.rip" },
          signal: AbortSignal.timeout(TIMEOUT),
        });
        if (res.status === 404) return { name };
        const data = res.status === 200 ? parse(await res.text()) : null;
        return data && data.nohesi_name ? { name, data } : { name, failed: true };
      } catch {
        return { name, failed: true };
      }
    })
  );
  await recordScores(env, "/scores", { data: answers.filter((a) => a.data).map((a) => a.data) }, now);
  const failed = answers.filter((a) => a.failed).map((a) => a.name);
  if (failed.length) await note(failed, now - 6 * 3_600_000 + 60_000); // ask again in a minute
}

// ------------------------------------------------------------- shaping ----

export function normaliseName(value) {
  const name = String(value || "").trim();
  return NAME_RE.test(name) && !/^\.+$/.test(name) ? name : "";
}

// A 17 digit id does not survive being a JSON number, so only text counts.
function steamId(value) {
  return typeof value === "string" && /^\d{17}$/.test(value) ? value : "";
}

// Their rows are rich; keep only what the site shows, and coerce types.
export function cleanScore(row) {
  if (!row || typeof row !== "object") return null;
  const ranking = row.ranking || {};
  return {
    name: String(row.nohesi_name || ""),
    pfp: /^https:\/\//.test(row.nohesi_pfp || "") ? String(row.nohesi_pfp) : "",
    steamid: steamId(row.steamid),
    steamName: String(row.steam_name || ""),
    map: String(row.map || ""),
    score: Number(row.score) || 0,
    combo: Number(row.combo) || 0,
    speed: Number(row.avg_speed) || 0,
    distance: Number(row.run_distance) || 0,
    time: Number(row.run_time) || 0,
    passed: Number(row.cars_passed) || 0,
    car: String(row.car_model || ""),
    created: String(row.created_at || ""),
    position: Number(ranking.position || row.rank_position) || 0,
    percentile: Number(ranking.percentile ?? row.percentile) || 0,
    percentileRange: String(ranking.percentile_range || row.percentile_range || ""),
    rankName: String(ranking.rank_name || ""),
    mode: String(row.mode || "solo"),
    prox: Number(row.prox_time) || 0,
    proxCombo: Number(row.prox_combo) || 0,
    tyre: String(row.tyre_compound || ""),
    camera: String(row.camera_type || ""),
    input: String(row.input ?? ""),
    lives: Number(row.lives_left) || 0,
    individual: Number(row.individual_score) || 0,
    certifiedRank: row.certified_rank == null ? "" : String(row.certified_rank),
    server: String(row.server_name || ""),
    traffic: String(row.traffic_type || ""),
    updated: String(row.updated_at || ""),
    memberCount: Array.isArray(row.team) ? row.team.length : 0,
    team: teamMembers(row),
    tier: Number(ranking.tier) || 0,
    total: Number(ranking.total_players || row.total_players) || 0,
  };
}

// Team rows carry the whole team; keep the shapes we render.
export function teamMembers(row) {
  if (!Array.isArray(row && row.team)) return [];
  return row.team
    .filter((m) => m && (m.nohesi_name || m.steam_name))
    .map((m) => ({
      name: String(m.nohesi_name || ""),
      steam: String(m.steam_name || ""),
      pfp: String(m.nohesi_pfp || m.steam_pfp || ""),
    }));
}

// ------------------------------------------------------------- queries ----

// row null with ok true means no such driver; ok false means nobody answered.
export async function profileResult(env, name, map = "", ttl = TTL) {
  const who = String(name || "");
  if (!who || who.length > 64 || /^\.+$/.test(who)) return { row: null, ok: true, stale: false };
  const res = await lb(`/scores/${encodeURIComponent(who)}${map ? `?map=${encodeURIComponent(map)}` : ""}`, env, ttl);
  return {
    row: res.status === 200 ? cleanScore(res.data) : null,
    ok: Boolean(res.ok),
    stale: Boolean(res.stale),
    fetchedAt: res.fetchedAt || 0,
  };
}

export async function profile(env, name) {
  return (await profileResult(env, name)).row;
}

export async function playerOnMap(env, name, map) {
  return (await profileResult(env, name, map)).row;
}

// An array with .ok, .stale and .fetchedAt on it.
export async function topScores(env, map, limit = 25, offset = 0) {
  const query = map
    ? `?map=${encodeURIComponent(map)}&limit=${limit}&offset=${offset}`
    : `?limit=${limit}&offset=${offset}`;
  const res = await lb(`/scores${query}`, env);
  const rows = ((res.data && res.data.data) || []).map(cleanScore).filter((r) => r && r.name);
  return Object.assign(rows, { ok: Boolean(res.ok), stale: Boolean(res.stale), fetchedAt: res.fetchedAt || 0 });
}

export async function thresholds(env, map) {
  if (!map) return [];
  const res = await lb(`/ranks/thresholds?map=${encodeURIComponent(map)}`, env, 600_000);
  return ((res.data && res.data.thresholds) || [])
    .filter((t) => t && t.rank)
    .map((t) => ({
      rank: String(t.rank),
      tier: Number(t.tier) || 0,
      min_score: Number(t.min_score) || 0,
      lowest_position: Number(t.lowest_position) || 0,
    }));
}

export function rankTone(rankName) {
  const key = String(rankName || "").toLowerCase();
  const tones = {
    certified: "#ff2d6f",
    sanctioned: "#a855f7",
    ghost: "#38bdf8",
    licensed: "#22d3ee",
    marked: "#fb7a3c",
    noticed: "#94a3b8",
    listed: "#64748b",
  };
  return tones[key] || "var(--ink-3)";
}
