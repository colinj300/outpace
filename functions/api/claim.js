import { json, fail, readJson } from "../_lib/db.js";
import { normaliseName, profile as lbProfile } from "../_lib/nohesi.js";
import { newToken, randomHex, sha256 } from "../_lib/auth.js";

// The overlay calls this with the name it read off the game and a stable
// install id. First claim creates the profile from the leaderboard; the token
// that comes back is what posts runs.
export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await readJson(request, 4096);
  } catch {
    return fail(400, "bad payload");
  }

  const name = normaliseName(body.name).toLowerCase();
  const install = String(body.install || "").replace(/[^a-zA-Z0-9_\-]/g, "").slice(0, 48);
  if (!name) return fail(400, "that name is not a valid No Hesi name");
  if (!install) return fail(400, "missing install id");

  const found = await lbProfile(env, name);
  if (!found) return fail(404, "no leaderboard entry for that name yet");

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO profiles (name, display, pfp, steamid, created_at, updated_at, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET display = excluded.display, pfp = excluded.pfp,
       steamid = excluded.steamid, synced_at = excluded.synced_at`
  )
    .bind(name, found.name, found.pfp, found.steamid, now, now, now)
    .run();

  const token = newToken();
  await env.DB.prepare(
    `INSERT INTO installs (id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, token_hash = excluded.token_hash,
       last_seen = excluded.last_seen`
  )
    .bind(install, name, await sha256(token), now, now)
    .run();

  return json({
    token,
    name,
    display: found.name,
    pfp: found.pfp,
    rank: found.rankName,
    tier: found.tier,
    position: found.position,
    profile: `/u/${encodeURIComponent(name)}`,
  });
}

export { json, randomHex };
