import { json, fail, sameOrigin } from "../_lib/db.js";

export async function onRequestGet({ env, data }) {
  if (!data.user) return fail(401, "sign in first");
  const { results } = await env.DB.prepare(
    `SELECT id, name, created_at, last_seen FROM devices WHERE user_id = ? ORDER BY created_at DESC`
  )
    .bind(data.user.id)
    .all();
  return json({ devices: results || [] });
}

export async function onRequestDelete({ request, env, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!data.user) return fail(401, "sign in first");
  const id = new URL(request.url).searchParams.get("id") || "";
  if (id) {
    await env.DB.prepare(`DELETE FROM devices WHERE id = ? AND user_id = ?`).bind(id, data.user.id).run();
  }
  return json({ ok: true });
}
