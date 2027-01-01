import { json, fail, profileRow, recentRuns, rateLimit, clientKey, isPublic, slowDown, unavailable } from "../_lib/db.js";
import { normaliseName, profileResult, mapName } from "../_lib/nohesi.js";

// Name availability and a preview of what the site would show.
export async function onRequestGet({ request, env }) {
  if (!(await rateLimit(env, clientKey(request, "lookup"), 60, 60_000))) return slowDown();

  const url = new URL(request.url);
  const name = normaliseName(url.searchParams.get("name")).toLowerCase();
  if (!name) return fail(400, "give a name");
  const map = String(url.searchParams.get("map") || "").slice(0, 64);

  const [{ row: found, ok }, local] = await Promise.all([profileResult(env, name, map), profileRow(env, name)]);
  if (!found && !local) return ok ? fail(404, "nothing under that name") : unavailable();
  const shown = local && local.listed !== 0;
  const ours = shown ? (await recentRuns(env, name, 12)).filter(isPublic).slice(0, 3) : [];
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
    published: Boolean(shown),
    verified: Boolean(local && local.verified),
    runs: ours.map((r) => ({ id: r.id, peak: r.peak, ts: r.ts })),
  });
}
