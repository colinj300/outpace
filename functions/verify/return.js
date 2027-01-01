// Where Steam sends the browser back to. Every check is here or in
// checkAnswer(); nothing in the address is believed until Steam confirms it.

import { profileRow, rateLimit, clientKey } from "../_lib/db.js";
import { readCookie } from "../_lib/auth.js";
import { profileResult } from "../_lib/nohesi.js";
import { OVERLAY, verifyPage } from "../_lib/html.js";
import { checkAnswer, cookie, prove, takeState } from "../_lib/steam.js";

const AGAIN = `Nothing was changed. Press ${OVERLAY.verify} in Outpace again, or reopen the link.`;

export async function onRequestGet({ request, env }) {
  const done = (options) => {
    const page = verifyPage(options);
    page.headers.append("set-cookie", cookie(request, "", 0));
    return page;
  };
  if (!(await rateLimit(env, clientKey(request, "verify"), 60, 60_000))) {
    return verifyPage({ state: "error", message: "Too many tries from here. Wait a minute.", status: 429 });
  }

  const query = new URL(request.url).searchParams;
  const state = query.get("s") || "";
  // without the cookie this is not the browser that read the page and pressed the button
  if (!state || readCookie(request, "op_verify") !== state) {
    return done({ state: "error", message: `This sign-in was not started in this browser. ${AGAIN}`, status: 403 });
  }
  const row = await takeState(env, state);
  if (!row) return done({ state: "expired", message: `This sign-in has expired or was already finished. ${AGAIN}`, status: 410 });

  const profile = await profileRow(env, row.name);
  const who = { name: row.name, display: (profile && profile.display) || row.name };
  if (query.get("openid.mode") === "cancel") return done({ ...who, state: "cancelled", message: AGAIN });

  const answer = await checkAnswer(request, env, state);
  if (answer.error) {
    console.log("verify refused:", answer.error);
    return done({
      ...who,
      state: "error",
      message: answer.down ? `Steam did not answer. ${AGAIN}` : `Steam did not confirm that sign-in. ${AGAIN}`,
      status: answer.down ? 503 : 403,
    });
  }

  // the board decides whose name it is, as it stands now
  const { row: board, ok } = await profileResult(env, row.name, "", 0);
  if (!ok || (board && !board.steamid)) {
    return done({ ...who, state: "error", message: `The leaderboard cannot say who owns that name right now. ${AGAIN}`, status: 503 });
  }
  if (!board || board.name.toLowerCase() !== row.name || board.steamid !== answer.steamid) {
    return done({
      ...who,
      state: "mismatch",
      message: `That Steam account is not the one behind @${row.name} on the leaderboard. Sign in with the account you play on. ${AGAIN}`,
      status: 403,
    });
  }

  if (!(await prove(env, row, answer.steamid, answer.nonce))) {
    return done({ ...who, state: "used", message: "That sign-in was already used.", status: 410 });
  }
  return done({ ...who, state: "done" });
}
