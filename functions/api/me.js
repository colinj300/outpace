import { json, fail, bearerUser, stats } from "../_lib/db.js";

// The app calls this after pairing to confirm who it is talking to.
export async function onRequestGet({ request, env }) {
  const user = await bearerUser(request, env);
  if (!user) return fail(401, "bad or missing device token");
  const totals = await stats(env, user.id);
  return json({
    handle: user.handle,
    name: user.name,
    accent: user.accent,
    runs: totals.runs,
    profile: `https://outpace.rip/u/${user.handle}`,
  });
}
