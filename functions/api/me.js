import { json, fail, bearerProfile, stats } from "../_lib/db.js";

// The overlay confirms who it is talking to before showing the profile link.
export async function onRequestGet({ request, env }) {
  const owner = await bearerProfile(request, env);
  if (!owner) return fail(401, "bad or missing token");
  const totals = await stats(env, owner.name);
  return json({
    name: owner.name,
    display: owner.display || owner.name,
    pfp: owner.pfp,
    runs: totals ? totals.runs : 0,
    profile: `https://outpace.rip/u/${encodeURIComponent(owner.name)}`,
  });
}
