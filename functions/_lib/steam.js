// "Sign in through Steam" (OpenID 2.0), used once to prove that a No Hesi name
// belongs to whoever is at the PC. Steam tells us a SteamID and nothing else;
// the leaderboard row for the name carries the SteamID it has to match.

import { hmacHex, randomHex, sha256 } from "./auth.js";
import { network } from "./db.js";
import { steamBase } from "./env.js";

const NS = "http://specs.openid.net/auth/2.0";
const ANY = "http://specs.openid.net/auth/2.0/identifier_select";
const LIFE = 15 * 60_000;
const MUST_SIGN = ["signed", "op_endpoint", "claimed_id", "identity", "return_to", "response_nonce", "assoc_handle"];

const endpoint = (env) => `${steamBase(env)}/openid/login`;

// ----------------------------------------------------------------- links ----

async function issue(request, env, code, name, install) {
  const now = Date.now();
  const net = network(request);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO verifications (code_hash, name, install, net, country, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      await sha256(code), name, install, net ? `${net[0]}${await sha256(`${code}|${net}`)}` : "",
      String((request.cf && request.cf.country) || "").slice(0, 2), now, now + LIFE
    )
    .run();
  await env.DB.prepare(`DELETE FROM verifications WHERE expires_at < ?`).bind(now - 86_400_000).run();
  return `${new URL(request.url).origin}/verify?c=${code}`;
}

// A linked PC's code is derived from its token and the clock, so asking twice
// gives the same link and stores one row.
export async function linkForToken(request, env, token, owner) {
  const slot = Math.floor(Date.now() / 300_000);
  const code = (await hmacHex(token, `verify:${slot}`)).slice(0, 32);
  return issue(request, env, code, owner.name, owner.install_id);
}

export function linkForInstall(request, env, name, install) {
  return issue(request, env, randomHex(16), name, install);
}

export async function findCode(env, code) {
  if (!/^[0-9a-f]{32}$/.test(String(code || ""))) return null;
  return env.DB.prepare(`SELECT * FROM verifications WHERE code_hash = ?`).bind(await sha256(code)).first();
}

// Is the browser where the link was asked for? "same", "other", or "unknown"
// when one side came over IPv4 and the other over IPv6.
export async function compareNetwork(request, row, code) {
  const net = network(request);
  if (!net && !row.net) return "same";
  if (!net || !row.net || net[0] !== row.net[0]) return "unknown";
  return row.net === `${net[0]}${await sha256(`${code}|${net}`)}` ? "same" : "other";
}

// --------------------------------------------------------------- sign-in ----

// The state ties the answer to the browser that read the page and pressed the
// button: it goes into the return address and into a cookie, and both must
// come back. Pressing again replaces it.
export async function begin(request, env, row, unlink) {
  const state = randomHex(24);
  const now = Date.now();
  const res = await env.DB.prepare(
    `UPDATE verifications SET state_hash = ?, state_at = ?, unlink = ?
      WHERE code_hash = ? AND used_at = 0 AND expires_at > ?`
  )
    .bind(await sha256(state), now, unlink ? 1 : 0, row.code_hash, now)
    .run();
  if (!res.meta.changes) return null;

  const origin = new URL(request.url).origin;
  const query = new URLSearchParams({
    "openid.ns": NS,
    "openid.mode": "checkid_setup",
    "openid.return_to": `${origin}/verify/return?s=${state}`,
    "openid.realm": origin,
    "openid.identity": ANY,
    "openid.claimed_id": ANY,
  });
  return { location: `${endpoint(env)}?${query}`, cookie: cookie(request, state, 900) };
}

export function cookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `op_verify=${value}; Path=/verify; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

// Takes the state out of circulation first, whatever the answer turns out to be.
export async function takeState(env, state) {
  if (!/^[0-9a-f]{48}$/.test(String(state || ""))) return null;
  const now = Date.now();
  return env.DB.prepare(
    `UPDATE verifications SET state_hash = NULL
      WHERE state_hash = ? AND used_at = 0 AND state_at > ? RETURNING *`
  )
    .bind(await sha256(state), now - LIFE)
    .first();
}

// -> { steamid, nonce } or { error }. `down` marks Steam not answering.
export async function checkAnswer(request, env, state) {
  const url = new URL(request.url);
  const q = url.searchParams;
  const seen = new Set();
  for (const key of q.keys()) {
    // Steam would check one copy and we would read another
    if (seen.has(key)) return { error: "repeated field" };
    seen.add(key);
  }
  const get = (key) => q.get(`openid.${key}`) || "";

  if (get("ns") !== NS || get("mode") !== "id_res") return { error: "not an answer" };
  if (get("op_endpoint") !== endpoint(env)) return { error: "wrong provider" };
  if (get("return_to") !== `${url.origin}/verify/return?s=${state}`) return { error: "wrong return address" };
  const signed = new Set(get("signed").split(","));
  if (!MUST_SIGN.every((field) => signed.has(field))) return { error: "unsigned fields" };
  const id = get("claimed_id").match(/^https:\/\/steamcommunity\.com\/openid\/id\/(7656119\d{10})$/);
  if (!id || get("identity") !== get("claimed_id")) return { error: "wrong identity" };
  const nonce = get("response_nonce");
  const when = nonce.match(/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ).{1,200}$/);
  if (!when || Math.abs(Date.now() - Date.parse(when[1])) > 600_000) return { error: "stale nonce" };

  const form = new URLSearchParams();
  for (const [key, value] of q) if (key.startsWith("openid.")) form.set(key, value);
  form.set("openid.mode", "check_authentication");
  let text = "";
  try {
    const res = await fetch(endpoint(env), {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/plain" },
      body: form.toString(),
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
    if (res.status !== 200) return { error: `steam ${res.status}`, down: true };
    text = await res.text();
  } catch {
    return { error: "steam did not answer", down: true };
  }
  const lines = text.split(/\r?\n/);
  if (!lines.includes("is_valid:true") || !lines.includes(`ns:${NS}`)) return { error: "steam says no" };
  return { steamid: id[1], nonce };
}

// Spend the code and apply it. Returns false if it was already spent.
export async function prove(env, row, steamid, nonce) {
  const now = Date.now();
  try {
    const spent = await env.DB.prepare(
      `UPDATE verifications SET used_at = ?, nonce = ?, net = '', country = '' WHERE code_hash = ? AND used_at = 0`
    )
      .bind(now, nonce, row.code_hash)
      .run();
    if (!spent.meta.changes) return false;
  } catch {
    return false; // that nonce has been used
  }

  const placeholder = `none:${randomHex(16)}`; // never equal to a SHA-256
  await env.DB.batch([
    // PCs that never proved the name, and proved ones of a previous holder, are out
    env.DB.prepare(
      `DELETE FROM installs WHERE name = ?1 AND id != ?2 AND (verified = 0 OR ?3 = 1
         OR EXISTS (SELECT 1 FROM profiles WHERE name = ?1 AND verified_steamid NOT IN ('', ?4)))`
    ).bind(row.name, row.install, row.unlink, steamid),
    // a PC that was refused before has no token yet: it gets one by claiming
    // again. A token it held for another name must not become one for this.
    env.DB.prepare(
      `INSERT INTO installs (id, name, token_hash, created_at, last_seen, verified) VALUES (?1, ?2, ?3, ?4, ?4, ?4)
       ON CONFLICT(id) DO UPDATE SET
         token_hash = CASE WHEN installs.name = excluded.name THEN installs.token_hash ELSE excluded.token_hash END,
         name = excluded.name, verified = excluded.verified`
    ).bind(row.install, row.name, placeholder, now),
    env.DB.prepare(`UPDATE profiles SET verified = ?, verified_steamid = ?, steamid = ?, updated_at = ? WHERE name = ?`)
      .bind(now, steamid, steamid, now, row.name),
  ]);
  return true;
}
