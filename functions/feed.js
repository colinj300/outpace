import { publicRuns } from "./_lib/db.js";
import { layout, html, runRow, empty } from "./_lib/html.js";

export async function onRequestGet({ env }) {
  const rows = await publicRuns(env, 60);
  const body = `
<header class="pagehead">
  <h1>Published runs</h1>
  <p class="pagehead__note">Runs recorded and posted by the overlay, newest first. Each one opens to its
  full curve. For leaderboard scores, see <a href="/rankings">the rankings</a>.</p>
</header>
${
  rows.length
    ? `<ul class="runlist">${rows.map((r) => runRow(r, r.name)).join("")}</ul>`
    : empty("No runs published yet.", "Install the overlay, finish a run, and it shows up here.", `<p><a class="btn btn--ghost" href="/start">How publishing works</a></p>`)
}`;
  return html(layout("Published runs", body, { path: "/feed", description: "No Hesi runs recorded by the Outpace overlay, each with its score curve." }));
}
