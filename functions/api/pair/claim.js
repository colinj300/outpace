import { json, fail, readJson } from "../../_lib/db.js";
import { newToken, randomHex, sha256 } from "../../_lib/auth.js";

// Polled by the app with its poll secret. Hands out the device token once.
export async function onRequestPost({ request, env }) {
  let body = {};
  try {
    body = await readJson(request, 2048);
  } catch {
    return fail(400, "bad payload");
  }
  const poll = String(body.poll || "");
  if (!poll) return fail(400, "missing poll secret");

  const pair = await env.DB.prepare(`SELECT * FROM pairs WHERE poll_hash = ?`).bind(await sha256(poll)).first();
  if (!pair) return fail(404, "unknown pairing");
  if (pair.claimed_at) return fail(410, "already claimed", { claimed: true });
  if (pair.expires_at < Date.now()) return fail(410, "code expired", { expired: true });
  if (!pair.user_id) return json({ pending: true }, { status: 202 });

  const user = await env.DB.prepare(`SELECT id, handle, name, accent FROM users WHERE id = ?`)
    .bind(pair.user_id)
    .first();
  if (!user) return fail(410, "account gone", { expired: true });

  const token = newToken();
  const deviceId = randomHex(12);
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO devices (id, user_id, name, token_hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(deviceId, user.id, pair.device || "this PC", await sha256(token), now, now),
    env.DB.prepare(`UPDATE pairs SET claimed_at = ? WHERE code = ?`).bind(now, pair.code),
  ]);

  return json({ token, user: { handle: user.handle, name: user.name, accent: user.accent } });
}

export { onRequestPost as onRequestGet };
