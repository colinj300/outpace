import { readCookie } from "./_lib/auth.js";
import { userBySession } from "./_lib/db.js";

const SKIP = /^\/(assets|cards)\//;

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  if (SKIP.test(path)) return context.next();

  const sessionId = readCookie(context.request, "op_sess");
  context.data.user = sessionId ? await userBySession(context.env, sessionId) : null;
  context.data.path = path;
  return context.next();
}
