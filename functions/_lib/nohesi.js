// Talk to the No Hesi leaderboard, with a short D1 cache so a burst of views
// does not hammer them. Their API is public and unversioned; everything here
// degrades to a friendly empty result when it changes.

const LB = "https://leaderboard-06nkmjf5r0.nohesi.gg";
const TTL = 120_000;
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

export async function lb(path, env, ttl = TTL) {
  const key = path;
  const now = Date.now();
  // the cache table is optional: a missing one must not break a page
  let hit = null;
  try {
    hit = await env.DB.prepare(`SELECT body, status, fetched_at FROM lb_cache WHERE key = ?`).bind(key).first();
  } catch {
    hit = null;
  }
  if (hit && now - hit.fetched_at < ttl) {
    return { status: hit.status, data: safeParse(hit.body), cached: true };
  }

  let status = 0;
  let body = "";
  try {
    const res = await fetch(LB + path, {
      headers: { accept: "application/json", "user-agent": "outpace.rip" },
      cf: { cacheTtl: 60 },
    });
    status = res.status;
    body = await res.text();
  } catch {
    if (hit) return { status: hit.status, data: safeParse(hit.body), cached: true, stale: true };
    return { status: 0, data: null };
  }

  if (status === 200) {
    try {
      await env.DB.prepare(
      `INSERT INTO lb_cache (key, body, status, fetched_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET body = excluded.body, status = excluded.status, fetched_at = excluded.fetched_at`
    )
        .bind(key, body, status, now)
        .run();
    } catch {
      /* no cache table, keep going */
    }
  }
  return { status, data: safeParse(body) };
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function normaliseName(value) {
  const name = String(value || "").trim();
  return NAME_RE.test(name) ? name : "";
}

// Their rows are rich; keep only what the site shows, and coerce types.
export function cleanScore(row) {
  if (!row) return null;
  const ranking = row.ranking || {};
  return {
    name: String(row.nohesi_name),
    pfp: typeof row.nohesi_pfp === "string" ? row.nohesi_pfp : "",
    steamid: String(row.steamid || ""),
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
    rankName: String(ranking.rank_name || ""),
    mode: String(row.mode || "solo"),
    prox: Number(row.prox_time) || 0,
    proxCombo: Number(row.prox_combo) || 0,
    tyre: String(row.tyre_compound || ""),
    camera: String(row.camera_type || ""),
    input: String(row.input || ""),
    lives: Number(row.lives_left) || 0,
    individual: Number(row.individual_score) || 0,
    certifiedRank: row.certified_rank == null ? "" : String(row.certified_rank),
    server: String(row.server_name || ""),
    traffic: String(row.traffic_type || ""),
    updated: String(row.updated_at || ""),
    lives: Number(row.lives_left) || 0,
    memberCount: Array.isArray(row.team) ? row.team.length : 0,
    team: teamMembers(row),
    tier: Number(ranking.tier) || 0,
    total: Number(ranking.total_players || row.total_players) || 0,
  };
}

export async function profile(env, name) {
  const res = await lb(`/scores/${encodeURIComponent(name)}`, env);
  if (res.status !== 200 || !res.data) return null;
  return cleanScore(res.data);
}

export async function topScores(env, map, limit = 25, offset = 0) {
  const query = map
    ? `?map=${encodeURIComponent(map)}&limit=${limit}&offset=${offset}`
    : `?limit=${limit}&offset=${offset}`;
  const res = await lb(`/scores${query}`, env);
  const rows = (res.data && res.data.data) || [];
  return rows.map(cleanScore).filter(Boolean);
}

export async function thresholds(env, map) {
  if (!map) return [];
  const res = await lb(`/ranks/thresholds?map=${encodeURIComponent(map)}`, env, 600_000);
  return (res.data && res.data.thresholds) || [];
}

export async function playerOnMap(env, name, map) {
  const res = await lb(`/scores/${encodeURIComponent(name)}?map=${encodeURIComponent(map)}`, env);
  if (res.status !== 200 || !res.data) return null;
  return cleanScore(res.data);
}

// The ladder reads like the board's own colours, not ours.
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

// Everything a player has scored, across maps and modes.
export async function playerHistory(env, name, limit = 100) {
  const res = await lb(`/scores?name=${encodeURIComponent(name)}&limit=${limit}`, env);
  const rows = (res.data && res.data.data) || [];
  return rows.map(cleanScore).filter(Boolean);
}

export function rankTone(rankName) {
  const key = String(rankName || "").toLowerCase();
  const tones = {
    certified: "#ff2d6f",
    sanctioned: "#a855f7",
    ghost: "#38bdf8",
    licensed: "#22d3ee",
    marked: "#f59e0b",
    noticed: "#94a3b8",
    listed: "#64748b",
  };
  return tones[key] || "var(--ink-3)";
}
