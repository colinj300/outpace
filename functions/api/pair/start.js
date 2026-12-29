import { json, fail, readJson, clientKey, rateLimit, sameOrigin } from "../../_lib/db.js";
import { newPairCode, randomHex, sha256 } from "../../_lib/auth.js";

const TTL_MS = 10 * 60 * 1000;

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!(await rateLimit(env, clientKey(request, "pairstart"), 12, 60_000))) {
    return fail(429, "too many pairing codes, wait a minute");
  }

  let body = {};
  try {
    body = await readJson(request, 4096);
  } catch {
    return fail(400, "bad payload");
  }

  const device = String(body.device || "this PC").slice(0, 48);
  const code = newPairCode(6);
  const poll = randomHex(24);
  const now = Date.now();

  await env.DB.prepare(
    `INSERT INTO pairs (code, device, poll_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)`
  )
    .bind(code, device, await sha256(poll), now, now + TTL_MS)
    .run();

  // Sweep anything stale so the table stays small.
  await env.DB.prepare(`DELETE FROM pairs WHERE expires_at < ?`).bind(now).run();

  return json({ code, poll, expiresIn: Math.floor(TTL_MS / 1000) });
}

export { onRequestPost as onRequestGet };
