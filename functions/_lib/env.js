// Where the two outside services live. Both can be pointed at a stand-in for
// tests, but only at a loopback address, so a stray variable in production can
// never hand identity or scores to somebody else's server.

const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):\d{1,5}$/;

function pick(value, fallback) {
  const text = String(value || "");
  return LOOPBACK.test(text) ? text : fallback;
}

export const leaderboardBase = (env) => pick(env && env.LB_BASE, "https://leaderboard-06nkmjf5r0.nohesi.gg");
export const steamBase = (env) => pick(env && env.STEAM_BASE, "https://steamcommunity.com");

// True only on a local test rig.
export const underTest = (env) => LOOPBACK.test(String((env && env.LB_BASE) || ""));
