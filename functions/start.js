import { layout, html } from "./_lib/html.js";

export async function onRequestGet() {
  const body = `
<header class="pagehead">
  <p class="kicker">Install</p>
  <h1>Get it working in four steps</h1>
  <p class="pagehead__note">Assetto Corsa, Content Manager and CSP. Windows only. Nothing is
  uploaded until you pair.</p>
</header>

<ol class="steps">
  <li><b>Install the overlay.</b> Download it below, drag the zip onto Content Manager and click
  Install, then open it from the app list in game. First run offers a one-time setup that
  installs Python for you.</li>
  <li><b>Drive.</b> The panel needs a minute to find your score, then races you against your own
  best with splits and a ghost line.</li>
  <li><b>Pair the site.</b> Pace tab, "Publish to outpace.rip", type your No Hesi name. That is
  all the account there is — the name is the identity, and your profile is built from the
  leaderboard.</li>
  <li><b>Race a friend.</b> Open their profile, press Share a pace, send the code. They paste it
  into their Pace tab and their overlay races your line instead of their own.</li>
</ol>

<section class="section">
  <div class="section__head"><h2 class="section__title">What gets published</h2></div>
  <p class="prose-lede">The score curve, car, map, distance and time of runs you finish. Nothing
  about your machine, no cookies, no analytics. Publishing pauses whenever you like.</p>
</section>

<p class="notfound__actions">
  <a class="btn" href="/download/outpace-4.7.zip" download>Download Outpace 4.7</a>
  <a class="btn btn--ghost" href="/rankings">Look at the rankings first</a>
</p>`;

  return html(layout("Get the overlay", body));
}
