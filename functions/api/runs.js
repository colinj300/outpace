import { json, fail, readJson, bearerProfile, cleanRun, insertRun } from "../_lib/db.js";

// App-authenticated push. The token decides who the run belongs to.
export async function onRequestPost({ request, env }) {
  const owner = await bearerProfile(request, env);
  if (!owner) return fail(401, "bad or missing token");

  let body = {};
  try {
    body = await readJson(request);
  } catch {
    return fail(400, "bad payload");
  }

  const incoming = Array.isArray(body.runs) ? body.runs : [body];
  if (incoming.length > 50) return fail(413, "send 50 runs at most");

  const stored = [];
  let rejected = 0;
  for (const raw of incoming) {
    const run = cleanRun(raw);
    if (!run) {
      rejected += 1;
      continue;
    }
    const id = await insertRun(env, owner.name, run);
    if (id) stored.push({ id, ts: run.ts });
  }

  return json({ stored, skipped: incoming.length - stored.length, rejected, name: owner.name });
}

export { onRequestPost as onRequestGet };
