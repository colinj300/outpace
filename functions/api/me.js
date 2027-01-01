import { json, fail, bearerProfile, bearerToken, badToken, stats, sameOrigin } from "../_lib/db.js";
import { linkForToken } from "../_lib/steam.js";

// Who this PC is talking as. `?verify=1` also hands out a fresh sign-in link;
// a plain poll never writes anything.
export async function onRequestGet({ request, env }) {
  const owner = await bearerProfile(request, env);
  if (!owner) return badToken();
  const verified = Boolean(owner.install_verified);
  const wants = new URL(request.url).searchParams.get("verify") === "1";
  const [totals, verifyUrl] = await Promise.all([
    stats(env, owner.name),
    wants && !verified && owner.steamid ? linkForToken(request, env, bearerToken(request), owner) : "",
  ]);
  return json({
    name: owner.name,
    display: owner.display || owner.name,
    pfp: owner.pfp,
    verified,
    verifyUrl,
    runs: totals ? totals.runs : 0,
    profile: `https://outpace.rip/u/${encodeURIComponent(owner.name)}`,
  });
}

// Unlink this PC: its token stops working at once. Its runs stay. A name that
// was proved stays locked, so linking again takes a Steam sign-in.
export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return fail(403, "not from here");
  const owner = await bearerProfile(request, env);
  if (!owner) return badToken();
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM installs WHERE id = ?`).bind(owner.install_id),
    env.DB.prepare(`DELETE FROM verifications WHERE install = ?`).bind(owner.install_id),
  ]);
  return json({ ok: true });
}
