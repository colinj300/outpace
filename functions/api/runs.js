import { json, fail, readJson, bearerUser, cleanRun, insertRun } from "../_lib/db.js";

// App-authenticated push. Accepts one run or a batch of up to 50.
export async function onRequestPost({ request, env }) {
  const user = await bearerUser(request, env);
  if (!user) return fail(401, "bad or missing device token");

  let body = {};
  try {
    body = await readJson(request);
  } catch {
    return fail(400, "bad payload");
  }

  const incoming = Array.isArray(body.runs) ? body.runs : [body];
  if (incoming.length > 50) return fail(413, "send 50 runs at most");

  const stored = [];
  const rejected = [];
  for (const raw of incoming) {
    const run = cleanRun(raw);
    if (!run) {
      rejected.push(raw && raw.ts ? raw.ts : null);
      continue;
    }
    const id = await insertRun(env, user.id, run);
    if (id) stored.push({ id, ts: run.ts });
  }

  return json({ stored, skipped: incoming.length - stored.length, rejected, handle: user.handle });
}

export { onRequestPost as onRequestGet };
