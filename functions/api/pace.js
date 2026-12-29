import { json, fail, readJson, bearerProfile, bestCurve, runById, rateLimit, clientKey } from "../_lib/db.js";
import { newPairCode } from "../_lib/auth.js";
import { mapName, normaliseName } from "../_lib/nohesi.js";

// A pace is a curve somebody shares so another driver can race it.
//   POST { runId }              share one of your runs
//   POST { name, map }          share your best on a map
export async function onRequestPost({ request, env }) {
  const owner = await bearerProfile(request, env);

  let body = {};
  try {
    body = await readJson(request, 4096);
  } catch {
    return fail(400, "bad payload");
  }

  // Sharing someone else's pace is allowed: it is public data.
  const who = normaliseName(body.name || "").toLowerCase() || (owner && owner.name);
  if (!who) return fail(400, "who?");

  let run = null;
  if (body.runId) {
    run = await runById(env, String(body.runId));
    if (!run) return fail(404, "no such run");
    if (owner && run.name !== owner.name && who !== run.name) return fail(403, "that run is not yours");
  } else {
    const map = String(body.map || "").toLowerCase();
    if (!map) return fail(400, "give a map or a run");
    run = await bestCurve(env, who, map);
    if (!run) return fail(404, "no run with a curve on that map yet");
  }

  let points = [];
  try {
    points = JSON.parse(run.curve || "[]");
  } catch {
    points = [];
  }
  if (points.length < 3) return fail(422, "that run has no curve to share");

  const code = newPairCode(6);
  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO paces (code, name, map, car, best, time, curve, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(code, run.name || who, run.track, run.car || "", run.peak, run.time, JSON.stringify(points), now)
    .run();

  return json({ code, map: mapName(run.track), url: `/p/${code}` });
}

// Resolve a code: the overlay calls this to import a pace.
export async function onRequestGet({ request, env }) {
  if (!(await rateLimit(env, clientKey(request, "pace"), 120, 60_000))) return fail(429, "slow down");
  const code = String(new URL(request.url).searchParams.get("code") || "").toUpperCase().slice(0, 8);
  if (!code) return fail(400, "give a code");

  const row = await env.DB.prepare(`SELECT * FROM paces WHERE code = ?`).bind(code).first();
  if (!row) return fail(404, "no pace with that code");

  await env.DB.prepare(`UPDATE paces SET uses = uses + 1 WHERE code = ?`).bind(code).run();
  return json({
    name: row.name,
    map: row.map,
    mapLabel: mapName(row.map),
    car: row.car,
    best: row.best,
    time: row.time,
    curve: JSON.parse(row.curve),
    normaliseName: normaliseName(row.name),
  });
}
