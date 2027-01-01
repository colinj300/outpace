import {
  json, fail, readJson, bearerProfile, bestCurve, runById, rateLimit, clientKey, isPublic, sameOrigin, slowDown,
  profileRow,
} from "../_lib/db.js";
import { newPairCode } from "../_lib/auth.js";
import { mapName, normaliseName } from "../_lib/nohesi.js";

// A pace is a curve somebody shares so another driver can race it.
//   POST { runId }              share one of your runs
//   POST { name, map }          share your best on a map
export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail(403, "not from here");
  if (!(await rateLimit(env, clientKey(request, "pace-new"), 20, 60_000))) return slowDown();
  const owner = await bearerProfile(request, env);

  let body = {};
  try {
    body = await readJson(request, 4096);
  } catch {
    return fail(400, "bad payload");
  }

  // Sharing someone else's pace is allowed: it is public data.
  const who = normaliseName(body.name).toLowerCase() || (owner && owner.name) || "";
  let run = null;
  if (body.runId) {
    run = await runById(env, body.runId);
    if (!run) return fail(404, "no such run");
    if (owner && run.name !== owner.name && who !== run.name) return fail(403, "that run is not yours");
    if (!isPublic(run)) return fail(422, "that run is held back and cannot be shared");
  } else {
    if (!who) return fail(400, "who?");
    const map = String(body.map || "").toLowerCase();
    if (!map) return fail(400, "give a map or a run");
    run = await bestCurve(env, who, map);
    if (!run) return fail(404, "no run with a curve on that map yet");
  }
  const holder = await profileRow(env, run.name);
  if (holder && holder.listed === 0) return fail(404, "no run with a curve on that map yet");

  let points = [];
  try {
    points = JSON.parse(run.curve || "[]");
  } catch {
    points = [];
  }
  if (points.length < 3) return fail(422, "that run has no curve to share");

  // one code per run: the unique index on run_id settles a race
  const existing = () => env.DB.prepare(`SELECT code FROM paces WHERE run_id = ?`).bind(run.id).first();
  let code = ((await existing()) || {}).code || "";
  for (let tries = 0; !code && tries < 4; tries += 1) {
    const fresh = newPairCode(6);
    const made = await env.DB.prepare(
      `INSERT OR IGNORE INTO paces (code, name, map, car, best, time, curve, created_at, run_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(fresh, run.name, run.track, run.car || "", run.peak, run.time, JSON.stringify(points), Date.now(), run.id)
      .run();
    code = made.meta.changes ? fresh : ((await existing()) || {}).code || "";
  }
  if (!code) return fail(503, "could not make a code, try again", {}, { "retry-after": "5" });

  return json({ code, map: mapName(run.track), url: `/p/${code}` });
}

// Resolve a code: the overlay calls this to import a pace.
export async function onRequestGet({ request, env }) {
  if (!(await rateLimit(env, clientKey(request, "pace"), 120, 60_000))) return slowDown();
  const code = String(new URL(request.url).searchParams.get("code") || "").toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(code)) return fail(400, "give a code");

  const row = await env.DB.prepare(`UPDATE paces SET uses = uses + 1 WHERE code = ? RETURNING *`).bind(code).first();
  if (!row) return fail(404, "no pace with that code");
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
