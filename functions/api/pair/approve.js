import { json, fail, readJson, sameOrigin, rateLimit, clientKey } from "../../_lib/db.js";

// Called from the signed-in site with the code the game is showing.
export async function onRequestPost({ request, env, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!data.user) return fail(401, "sign in first");
  if (!(await rateLimit(env, clientKey(request, "pairapprove"), 20, 60_000))) {
    return fail(429, "too many attempts, wait a minute");
  }

  let body = {};
  try {
    body = await readJson(request, 1024);
  } catch {
    return fail(400, "bad payload");
  }

  const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (code.length !== 6) return fail(400, "codes are six characters");

  const pair = await env.DB.prepare(`SELECT * FROM pairs WHERE code = ?`).bind(code).first();
  if (!pair) return fail(404, "no code like that");
  if (pair.claimed_at) return fail(409, "that code has already been used");
  if (pair.expires_at < Date.now()) return fail(410, "that code expired, start again in the game");
  if (pair.user_id && pair.user_id !== data.user.id) return fail(409, "that code belongs to someone else");

  await env.DB.prepare(`UPDATE pairs SET user_id = ? WHERE code = ?`).bind(data.user.id, code).run();
  return json({ ok: true, device: pair.device || "this PC" });
}

export { onRequestPost as onRequestGet };
