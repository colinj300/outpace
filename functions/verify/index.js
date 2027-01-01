// The page behind a sign-in link. It says whose name and which PC before
// anything happens, because the link may have come from somebody else.

import { profileRow, rateLimit, clientKey, sameOrigin } from "../_lib/db.js";
import { OVERLAY, verifyPage } from "../_lib/html.js";
import { begin, compareNetwork, findCode } from "../_lib/steam.js";

const MESSAGE = {
  expired: `This link is unknown or more than 15 minutes old. Press ${OVERLAY.verify} in Outpace for a new one.`,
  used: "This link has done its job. If that was not you, sign in again from your own PC to take the name back.",
  other:
    "This link was made on a different network from the one you are on now. If somebody sent it to you, close this page: signing in would give their PC your name. If it is yours, open it on the PC that runs the game, with any VPN off.",
  unknown:
    `We cannot tell whether the PC that asked for this is on your network. If you did not press ${OVERLAY.verify} in Outpace yourself just now, close this page.`,
  busy: "Too many tries from here. Wait a minute and open the link again.",
};

async function prepare(request, env, code) {
  if (!(await rateLimit(env, clientKey(request, "verify"), 60, 60_000))) {
    return { page: verifyPage({ state: "error", message: MESSAGE.busy, status: 429 }) };
  }
  const row = await findCode(env, code);
  if (row && row.used_at) return { page: verifyPage({ state: "used", message: MESSAGE.used, status: 410 }) };
  if (!row || row.expires_at < Date.now()) {
    return { page: verifyPage({ state: "expired", message: MESSAGE.expired, status: 410 }) };
  }
  const where = await compareNetwork(request, row, code);
  if (where === "other") return { page: verifyPage({ state: "error", name: row.name, message: MESSAGE.other, status: 403 }) };
  return { row, where };
}

async function askPage(env, row, code, where, status = 200) {
  const [profile, others] = await Promise.all([
    profileRow(env, row.name),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM installs WHERE name = ? AND verified > 0 AND id != ?`)
      .bind(row.name, row.install)
      .first(),
  ]);
  const minutes = Math.round((Date.now() - row.created_at) / 60_000);
  const from = row.country && row.country !== "XX" ? ` from ${row.country}` : "";
  return verifyPage({
    state: "ask",
    name: row.name,
    display: (profile && profile.display) || row.name,
    pc: `PC ending ${row.install.slice(-4).toUpperCase()}, asked ${minutes < 1 ? "just now" : `${minutes} min ago`}${from}`,
    action: "/verify",
    method: "post",
    fields: { c: code },
    warn: where === "unknown" ? MESSAGE.unknown : "",
    others: others ? others.n : 0,
    status,
  });
}

export async function onRequestGet({ request, env }) {
  const code = new URL(request.url).searchParams.get("c") || "";
  const { page, row, where } = await prepare(request, env, code);
  return page || askPage(env, row, code, where);
}

export async function onRequestPost({ request, env }) {
  // browsers always send Origin with a form post; no other site may press this button
  if (!request.headers.get("Origin") || !sameOrigin(request)) {
    return verifyPage({ state: "error", message: "Open the link from Outpace and press the button there.", status: 403 });
  }
  let form;
  try {
    form = await request.formData();
  } catch {
    form = new FormData();
  }
  const code = String(form.get("c") || "");
  const { page, row, where } = await prepare(request, env, code);
  if (page) return page;
  if (where === "unknown" && form.get("sure") !== "1") return askPage(env, row, code, where, 400);

  const next = await begin(request, env, row, form.get("unlink") === "1");
  if (!next) return verifyPage({ state: "expired", message: MESSAGE.expired, status: 410 });
  return new Response(null, {
    status: 303,
    headers: { location: next.location, "set-cookie": next.cookie, "cache-control": "no-store" },
  });
}
