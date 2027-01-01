import {
  json, fail, readBytes, parseBody, TOO_LARGE, bearerProfile, bearerToken, badToken, cleanRun, insertRuns, rateLimit,
  sameOrigin, slowDown,
} from "../_lib/db.js";
import { checkSignature } from "../_lib/auth.js";
import { flagRun, flagAgainstBoard } from "../_lib/sanity.js";

const SKEW = 600_000;

// App-authenticated push. The token decides who the run belongs to. From 4.8
// the body is signed with the token; older overlays send none and are stored
// as unsigned.
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail(403, "not from here");
  const owner = await bearerProfile(request, env);
  if (!owner) return badToken();
  if (!(await rateLimit(env, `runs:${owner.install_id}`, 60, 60_000))) return slowDown();

  let bytes;
  try {
    bytes = await readBytes(request, 512 * 1024);
  } catch (error) {
    if (error.message === TOO_LARGE) return fail(413, "send 512 KB at most");
    return fail(400, "bad payload");
  }

  const ts = request.headers.get("X-Outpace-Ts");
  const sig = request.headers.get("X-Outpace-Sig");
  const signed = ts !== null || sig !== null;
  if (signed) {
    if (!/^\d{13}$/.test(ts || "") || !(await checkSignature(bearerToken(request), ts, bytes, sig))) {
      return fail(401, "that signature does not match", { code: "bad_signature" });
    }
    if (Math.abs(Date.now() - Number(ts)) > SKEW) {
      return fail(401, "this PC's clock is more than ten minutes off", { code: "clock", now: Date.now() });
    }
  }

  let body;
  try {
    body = parseBody(bytes);
  } catch {
    return fail(400, "bad payload");
  }
  const incoming = Array.isArray(body.runs) ? body.runs : [body];
  if (incoming.length > 50) return fail(413, "send 50 runs at most");
  if (!(await rateLimit(env, `runday:${owner.install_id}`, 2000, 86_400_000, Math.max(1, incoming.length)))) {
    return slowDown(3600, "that is a lot of runs for one day");
  }

  const runs = [];
  const rejectedRuns = [];
  for (const raw of incoming) {
    const run = cleanRun(raw);
    if (!run) {
      const from = raw && typeof raw === "object" ? raw : {};
      rejectedRuns.push({ ts: Number(from.ts) || 0, peak: Number(from.peak) || 0, reason: "missing or impossible values" });
      continue;
    }
    run.flagList = flagRun(run);
    runs.push(run);
  }
  await flagAgainstBoard(env, owner.name, runs);
  for (const run of runs) run.flags = JSON.stringify(run.flagList);

  const stored = await insertRuns(env, owner, runs, signed);
  return json({
    stored: stored.map(({ id, ts: at }) => ({ id, ts: at })),
    skipped: incoming.length - stored.length,
    rejected: rejectedRuns.length,
    name: owner.name,
    rejectedRuns,
    flagged: runs.filter((r) => r.flagList.length).map((r) => ({ ts: r.ts, peak: r.peak, flags: r.flagList })),
  });
}
