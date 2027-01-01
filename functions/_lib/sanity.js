// Checks on a published run. None of this proves anything: the overlay is open
// source and a careful liar passes. It keeps broken clocks, unit mix-ups and
// lazy fakes off the front page. A flagged run is stored and shown to its
// driver, marked; tools/moderate.py can clear it.

import { MAPS, profileResult, topScores } from "./nohesi.js";

const MAX_TIME = 660; // No Hesi runs stop at ten minutes; one minute of slack
const MAX_SPEED = 120; // metres a second, averaged over the run (432 km/h)
const SKEW = 600_000;

export function flagRun(run, now = Date.now()) {
  const flags = [];
  if (run.time > MAX_TIME) flags.push("time");
  if (run.dist / Math.max(1, run.time) > MAX_SPEED) flags.push("speed");
  if (run.ts > now + SKEW) flags.push("future");

  const points = JSON.parse(run.curve);
  if (points.length >= 3) {
    let order = true;
    let high = 0;
    let time = 0;
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      if (i && p.d < points[i - 1].d) order = false;
      if (p.s < high * 0.98) order = false; // rounding and a late read, not a drop
      if (p.t != null && p.t < time) order = false;
      high = Math.max(high, p.s);
      time = p.t ?? time;
    }
    if (!order) flags.push("curve_order");
    const end = points[points.length - 1];
    // the last sample can trail the peak a little
    if (Math.abs(end.s - run.peak) > run.peak * 0.15 || end.d > run.dist * 1.1 + 100 || time > run.time + 15) {
      flags.push("curve_end");
    }
  }
  return flags;
}

// Against the real board. Loose on purpose: a run reaches us before the board
// has it, a new driver's best can jump, and a crash can void points the overlay
// had already counted. Skipped when the board does not answer.
export async function flagAgainstBoard(env, name, runs) {
  const maps = [...new Set(runs.map((r) => r.track))].filter((id) => MAPS.some(([key]) => key === id));
  await Promise.all(
    maps.map(async (map) => {
      const here = runs.filter((r) => r.track === map);
      const top = Math.max(...here.map((r) => r.peak));
      const [mine, board] = await Promise.all([profileResult(env, name, map), topScores(env, map, 25, 0)]);
      let best = mine.row ? mine.row.score : 0;
      if (best && top > best * 5) {
        const again = await profileResult(env, name, map, 0);
        best = Math.max(best, again.row ? again.row.score : 0);
      }
      const record = board.length ? board[0].score : 0;
      for (const run of here) {
        // early bests jump by far more than five times, so only a jump into the
        // top of the board counts
        if (best && run.peak > best * 5 && run.peak > record * 0.1) run.flagList.push("board");
        if (record && run.peak > record * 1.25) run.flagList.push("record");
      }
    })
  );
}
