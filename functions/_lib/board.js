// One map's leaderboard, as it really stands.
//
// /scores?map=X only lists drivers whose best score anywhere is on X: whoever
// leads two maps is missing from one of them. /scores/<name>?map=X is right for
// one driver at a time. So a board here is their list, plus everyone in the
// overall top 300 looked up by name, a few at a time behind the page.

import { MAPS, fromSnapshot, later, probeScores, thresholds, topScores } from "./nohesi.js";
import { rateLimit } from "./db.js";

const BLOCK = 100;
const POOL = 300; // how far down the overall board to look for missing drivers
const BATCH = 24; // lookups behind one page view
const AGAIN = 6 * 3_600_000;
export const DEPTH = 500; // drivers we can place on a map

// The tier a score earns on a map, from that map's own thresholds.
export function tierOn(tiers, score) {
  let held = null;
  for (const t of tiers) if (t.min_score <= score && (!held || t.min_score > held.min_score)) held = t;
  return held;
}

// Scores cannot be compared between maps, so a driver is placed between two
// points every map has: the lowest ranked score and the record. 0 to 100,
// logarithmic, because scores are. A mid-table driver lands near 45 on each map.
export function mapScale(tiers, record) {
  const floor = Math.min(...tiers.map((t) => t.min_score).filter((s) => s > 0));
  if (!Number.isFinite(floor) || !(record > floor)) return null;
  const span = Math.log(record / floor);
  return (score) => Math.max(0, Math.min(100, (Math.log(Math.max(score, 1) / floor) / span) * 100));
}

// Best known score on each map: { [map]: { name, score } }.
export async function records(env) {
  const out = {};
  try {
    const { results } = await env.DB.prepare(
      `SELECT map, json_extract(extra, '$.display') AS display, name, MAX(score) AS score FROM scores
        WHERE map IN (${MAPS.map(() => "?").join(", ")}) GROUP BY map`
    )
      .bind(...MAPS.map(([id]) => id))
      .all();
    for (const row of results || []) out[row.map] = { name: row.display || row.name, score: row.score };
  } catch {
    /* no history table: the page does without */
  }
  return out;
}

async function seen(env, map, count) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT s.* FROM scores s
         JOIN (SELECT name, MAX(score) AS top FROM scores WHERE map = ?1 GROUP BY name ORDER BY top DESC LIMIT ?2) b
           ON s.name = b.name AND s.score = b.top
        WHERE s.map = ?1`
    )
      .bind(map, count)
      .all();
    return (results || []).map(fromSnapshot);
  } catch {
    return [];
  }
}

// Drivers near the top overall whose best is elsewhere, not asked about lately.
async function missing(env, map) {
  const blocks = await Promise.all([0, 100, 200].map((offset) => topScores(env, "", BLOCK, offset)));
  const names = blocks.flat().slice(0, POOL).filter((r) => r.map !== map).map((r) => r.name.toLowerCase());
  const { results } = await env.DB.prepare(`SELECT name, checked_at FROM probes WHERE map = ?`).bind(map).all();
  const asked = new Map((results || []).map((r) => [r.name, r.checked_at]));
  const fresh = names.filter((n) => !asked.has(n));
  const old = names.filter((n) => asked.get(n) < Date.now() - AGAIN).sort((a, b) => asked.get(a) - asked.get(b));
  return { fresh, due: [...fresh, ...old] };
}

async function fill(env, map, names) {
  if (!names.length || !(await rateLimit(env, `probe:${map}`, 1, 15_000))) return;
  await probeScores(env, map, names.slice(0, BATCH));
}

// An array of rows with .ok, .stale, .fetchedAt and .filling. `complete` also
// looks for missing drivers.
export async function mapBoard(env, map, limit = 25, offset = 0, { complete = false } = {}) {
  const need = Math.min(DEPTH, offset + limit);
  const blocks = Array.from({ length: Math.ceil(need / BLOCK) }, (_, i) => topScores(env, map, BLOCK, i * BLOCK));
  const [lists, known, tiers, gaps] = await Promise.all([
    Promise.all(blocks),
    seen(env, map, need),
    thresholds(env, map),
    complete ? missing(env, map).catch(() => null) : null,
  ]);

  const best = new Map();
  for (const row of [...lists.flat(), ...known]) {
    const key = row.name.toLowerCase();
    const held = best.get(key);
    if (row.map === map && (!held || row.score > held.score)) best.set(key, { ...(held || {}), ...row, pfp: row.pfp || (held && held.pfp) || "" });
  }
  const rows = [...best.values()]
    .sort((a, b) => b.score - a.score)
    .slice(offset, need)
    .map((row) => {
      const tier = tierOn(tiers, row.score);
      // the position on a listed row is its place overall, not on this map
      return { ...row, position: 0, rankName: tier ? tier.rank : row.rankName, tier: tier ? tier.tier : row.tier };
    });

  if (gaps && gaps.due.length) later(fill(env, map, gaps.due));
  const first = lists[0];
  return Object.assign(rows, {
    ok: first.ok || rows.length > 0,
    stale: first.stale,
    fetchedAt: first.fetchedAt,
    tiers,
    filling: Boolean(gaps && gaps.fresh.length > BATCH),
    top: best.size ? Math.max(...[...best.values()].map((r) => r.score)) : 0,
  });
}

