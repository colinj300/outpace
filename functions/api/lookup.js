import { json, fail, profileRow, recentRuns, rateLimit, clientKey } from "../_lib/db.js";
import { normaliseName, profile as lbProfile, playerOnMap, mapName } from "../_lib/nohesi.js";

// Name availability and a preview of what the site would show.
export async function onRequestGet({ request, env }) {
  if (!(await rateLimit(env, clientKey(request, "lookup"), 60, 60_000))) return fail(429, "slow down a moment");

  const url = new URL(request.url);
  const name = normaliseName(url.searchParams.get("name") || "").toLowerCase();
  if (!name) return fail(400, "give a name");
  const map = url.searchParams.get("map") || "";

  const found = map ? await playerOnMap(env, name, map) : await lbProfile(env, name);
  const local = await profileRow(env, name);
  const ours = local ? await recentRuns(env, name, 3) : [];

  if (!found && !local) return fail(404, "nothing under that name");
  return json({
    name,
    found: Boolean(found),
    display: (found && found.name) || name,
    pfp: (found && found.pfp) || "",
    map: map ? mapName(map) : "",
    score: found ? found.score : 0,
    position: found ? found.position : 0,
    total: found ? found.total : 0,
    rank: found ? found.rankName : "",
    tier: found ? found.tier : 0,
    published: Boolean(local),
    runs: ours.map((r) => ({ id: r.id, peak: r.peak, ts: r.ts })),
  });
}
