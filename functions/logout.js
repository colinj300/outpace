import { clearSessionCookie, readCookie, sha256 } from "./_lib/auth.js";
import { redirect } from "./_lib/html.js";

export async function onRequestPost({ request, env }) {
  const session = readCookie(request, "op_sess");
  if (session) {
    await env.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind(session).run();
  }
  return redirect("/", { "set-cookie": clearSessionCookie() });
}

export { onRequestPost as onRequestGet };
