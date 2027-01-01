import {
  json, fail, readJson, profileRow, rateLimit, clientKey, sameOrigin, slowDown, unavailable,
} from "../_lib/db.js";
import { normaliseName, profileResult, topScores } from "../_lib/nohesi.js";
import { newToken, sha256 } from "../_lib/auth.js";
import { linkForInstall, linkForToken } from "../_lib/steam.js";

// The overlay calls this with the name it read off the game and a stable
// install id. First claim creates the profile from the leaderboard; the token
// that comes back is what posts runs. Anyone can claim a name nobody has
// proved. Once Steam has proved one, only PCs that signed in can hold it.
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail(403, "not from here");
  let body = {};
  try {
    body = await readJson(request, 4096);
  } catch {
    return fail(400, "bad payload");
  }

  // a PC waiting for its sign-in to finish asks again with check: true
  const checking = body.check === true;
  const allowed = checking
    ? await rateLimit(env, clientKey(request, "claim-check"), 30, 60_000)
    : await rateLimit(env, clientKey(request, "claim"), 20, 60_000);
  if (!allowed) return slowDown();

  const install = String(body.install || "").replace(/[^a-zA-Z0-9_\-]/g, "").slice(0, 48);
  if (!install) return fail(400, "missing install id");

  let name = normaliseName(body.name).toLowerCase();

  // With no name given, find the row by SteamID. Never by Steam display name:
  // those are not unique, and a match would publish under somebody else. The id
  // is only claimed here; verifying is what proves it.
  if (!name && /^7656119\d{10}$/.test(String(body.steamid || ""))) {
    const needle = String(body.steamid);
    const pages = await Promise.all([0, 100, 200].map((offset) => topScores(env, "", 100, offset)));
    const best = pages
      .flat()
      .filter((row) => row.steamid === needle)
      .sort((a, b) => b.score - a.score)[0];
    if (best) name = normaliseName(best.name).toLowerCase();
    else if (pages.some((page) => !page.ok)) return unavailable();
  }
  if (!name) return fail(400, "your Steam account is not in the top 300, so type your No Hesi name");

  const [local, held] = await Promise.all([
    profileRow(env, name),
    env.DB.prepare(`SELECT verified FROM installs WHERE id = ? AND name = ?`).bind(install, name).first(),
  ]);
  const verified = Boolean(held && held.verified);
  if (local && local.verified && !verified) {
    return fail(409, "that name is locked to its owner. Sign in through Steam to use it here (Outpace 4.8 or newer)", {
      code: "name_taken",
      name,
      verifyUrl: checking ? "" : await linkForInstall(request, env, name, install),
    });
  }

  const { row: found, ok } = await profileResult(env, name);
  if (!found && !ok && !local) return unavailable();
  if (ok && (!found || found.name.toLowerCase() !== name)) return fail(404, "no leaderboard entry for that name yet");

  const now = Date.now();
  const token = newToken();
  const display = found ? found.name : local.display || name;
  const pfp = found ? found.pfp : local.pfp;
  const steamid = (found ? found.steamid : local.steamid) || "";
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO profiles (name, display, pfp, steamid, created_at, updated_at, synced_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET display = excluded.display, pfp = excluded.pfp,
         steamid = excluded.steamid, synced_at = excluded.synced_at`
    ).bind(name, display, pfp, steamid, now, now, now),
    // one live token per PC; moving to another name drops the proof of the old one
    env.DB.prepare(
      `INSERT INTO installs (id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         verified = CASE WHEN installs.name = excluded.name THEN installs.verified ELSE 0 END,
         name = excluded.name, token_hash = excluded.token_hash, last_seen = excluded.last_seen`
    ).bind(install, name, await sha256(token), now, now),
  ]);

  return json({
    token,
    name,
    display,
    pfp,
    verified,
    verifyUrl:
      verified || checking || !steamid
        ? ""
        : await linkForToken(request, env, token, { name, install_id: install }),
    rank: found ? found.rankName : "",
    tier: found ? found.tier : 0,
    position: found ? found.position : 0,
    profile: `/u/${encodeURIComponent(name)}`,
  });
}
