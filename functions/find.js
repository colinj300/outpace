// GET /find?name=someone: the search box works with JS off.
import { normaliseName } from "./_lib/nohesi.js";
import { layout, html, errorPage, findForm, redirect } from "./_lib/html.js";

export function onRequestGet({ request }) {
  const raw = (new URL(request.url).searchParams.get("name") || "").trim().replace(/^@/, "");
  const name = normaliseName(raw);
  if (name) return redirect(`/u/${encodeURIComponent(name.toLowerCase())}`);
  if (raw) {
    return errorPage(400, "That is not a No Hesi name", "Names are up to 32 letters, numbers, dots, dashes and underscores. Use the one on the leaderboard, not the Steam name.", {
      find: true,
      value: raw.slice(0, 32),
      path: "/find",
    });
  }
  return html(
    layout("Find a driver", `<header class="pagehead"><h1>Find a driver</h1>
  <p class="pagehead__note">Type the name exactly as the No Hesi leaderboard spells it.</p></header>${findForm({ label: "No Hesi name" })}`, { path: "/find", noindex: true })
  );
}
