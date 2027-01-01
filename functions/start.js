import { layout, html, OVERLAY as ui } from "./_lib/html.js";

const VERSION = "4.8";

export async function onRequestGet() {
  const body = `
<header class="pagehead">
  <h1>Get Outpace</h1>
  <p class="pagehead__note">An in-game overlay for Assetto Corsa on No Hesi servers.</p>
</header>

<div class="getbox">
  <a class="btn" href="/download/outpace-${VERSION}.zip" download>Download Outpace ${VERSION}</a>
  <p class="hint">Needs Windows, Content Manager and Custom Shaders Patch. Free.</p>
  <div class="getbox__note">
    <h2>It publishes by itself</h2>
    <p>After your first finished run, Outpace sends your public Steam ID. If it matches a driver in the top 300 on No Hesi, it links this PC to your name and posts that run and every one after it. You do not press anything.</p>
    <p><b>${ui.pause}</b> stops it at any time. To post no runs at all, press <b>${ui.noAuto}</b> in the Publishing window
    before your first run.</p>
  </div>
</div>

<ol class="steps">
  <li><h2>Install the overlay</h2>
  <p>Drag the zip onto Content Manager and press Install, then open Outpace from the app list in game. The first run
  offers a one-time setup that installs Python for you.</p></li>
  <li><h2>Drive</h2>
  <p>The panel takes about a minute of scoring to find your score. After that it races you against your own best, with
  splits and a ghost line.</p></li>
  <li><h2>Check your name</h2>
  <p>Linking happens by itself after your first finished run. If it finds no match or picks the wrong name, open the graph
  window, then Settings, General, Publishing, and press <b>${ui.open}</b>. In the Publishing window, type your No Hesi
  name and press <b>${ui.link}</b>. If a wrong name is already linked, press <b>${ui.forget}</b> first. There is no
  account and no password.</p></li>
  <li id="verify"><h2>Verify it is you</h2>
  <p>Press <b>${ui.verify}</b> in the Publishing window and sign in on Steam's own page. We compare your public Steam ID with the one the
  leaderboard lists for that name. Once it matches, no other PC can publish under it unless it signs in to the same
  Steam account. Your password goes to Steam, never to us. It is optional; you can publish without it.</p></li>
  <li><h2>Race a friend</h2>
  <p>Open their profile and press Share a pace to get a six-character code. Paste it in the Publishing window and
  press <b>${ui.follow}</b>: your overlay then races their line instead of yours.</p></li>
</ol>

<section class="section">
  <div class="section__head"><h2 class="section__title">What the site knows</h2></div>
  <dl class="facts">
    <div><dt>Sent to link you</dt><dd>After your first finished run: your public Steam ID, or the name you
    typed, and a random install id so one PC can be told from another.</dd></div>
    <div><dt>Sent once you are linked</dt><dd>The score curve, car, map, distance, time and session type of every run you
    finish. <b>${ui.pause}</b> stops it; <b>${ui.forget}</b> unlinks this PC.</dd></div>
    <div><dt>Sent when you verify</dt><dd>Your public Steam ID, confirmed by Steam. The link also notes the country and a
    scrambled form of the network it was asked from, until it is used or about a day after it runs out. One short-lived
    cookie holds the sign-in together.</dd></div>
    <div><dt>Shown publicly</dt><dd>Your published runs, next to scores and ranks that No Hesi already makes public. The
    Steam ID the leaderboard lists for a linked name is stored but not shown.</dd></div>
    <div><dt>Visiting this site</dt><dd>No ads and no account cookies. IP addresses are kept for up to about a day to stop
    abuse. Cloudflare hosts the site and may add its own script to count page views.</dd></div>
  </dl>
</section>`;

  return html(layout("Get the overlay", body, { path: "/start", description: "Download the Outpace overlay for Assetto Corsa, see what it publishes by itself, and verify your name through Steam." }));
}
