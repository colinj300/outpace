import { esc, layout, redirect } from "./_lib/html.js";

function body(message = "", tone = "") {
  return `
<header class="pagehead"><p class="kicker">Devices</p><h1>Pair the overlay</h1>
  <p class="pagehead__note">In the game, open Outpace, go to the Publish tab and press
  <b>Pair this PC</b>. It shows a six-character code. Type it here and the runs start flowing.</p></header>
${message ? `<p class="chip chip--${tone || "good"}">${esc(message)}</p>` : ""}
<form class="filters formstack" method="post" style="max-width:420px">
  <label class="field"><span>Pairing code</span>
    <input name="code" required minlength="6" maxlength="6" placeholder="BCDF2K"
      style="text-transform:uppercase;letter-spacing:.3em;font-family:var(--mono);font-size:20px" autofocus></label>
  <div class="filters__foot"><span class="hint">Codes last ten minutes.</span>
    <button class="btn" type="submit">Pair device</button></div>
</form>
<section class="section">
  <div class="section__head"><h2 class="section__title">Paired devices</h2></div>
  <ul class="plainlist" id="devices"><li class="hint">Loading…</li></ul>
</section>
<script>
(async () => {
  const list = document.getElementById("devices");
  try {
    const res = await fetch("/api/devices");
    const { devices } = await res.json();
    if (!devices.length) { list.innerHTML = '<li class="hint">No devices yet.</li>'; return; }
    list.innerHTML = devices.map((d) =>
      '<li data-id="' + d.id + '"><b>' + d.name.replace(/[<>&]/g, "") + "</b>" +
      ' <span class="muted">paired ' + new Date(d.created_at).toLocaleDateString("en-GB") + "</span> " +
      '<button class="btn btn--quiet btn--sm" type="button">Remove</button></li>').join("");
    list.querySelectorAll("button").forEach((b) => b.addEventListener("click", async (e) => {
      const li = e.target.closest("li");
      await fetch("/api/devices?id=" + encodeURIComponent(li.dataset.id), { method: "DELETE" });
      li.remove();
    }));
  } catch { list.innerHTML = '<li class="hint">Could not load devices.</li>'; }
})();
</script>`;
}

export async function onRequestGet({ env, data }) {
  if (!data.user) return redirect("/login");
  const url = new URL(data.path || "/", "https://x");
  void url;
  return new Response(layout(data.user, "Pair a device", body(), { accent: data.user.accent }), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export async function onRequestPost({ request, env, data }) {
  if (!data.user) return redirect("/login");
  const form = await request.formData();
  const code = String(form.get("code") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

  const pair = await env.DB.prepare(`SELECT * FROM pairs WHERE code = ?`).bind(code).first();
  if (!pair) {
    return new Response(layout(data.user, "Pair a device", body("No code like that — check the screen in game.", "bad"), { accent: data.user.accent }), {
      status: 400,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  if (pair.claimed_at) {
    return new Response(layout(data.user, "Pair a device", body("That code is already used. Start again in game.", "bad"), { accent: data.user.accent }), {
      status: 409,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  if (pair.expires_at < Date.now()) {
    return new Response(layout(data.user, "Pair a device", body("That code expired. Start again in game.", "bad"), { accent: data.user.accent }), {
      status: 410,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  if (pair.user_id && pair.user_id !== data.user.id) {
    return new Response(layout(data.user, "Pair a device", body("That code belongs to another account.", "bad"), { accent: data.user.accent }), {
      status: 409,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  await env.DB.prepare(`UPDATE pairs SET user_id = ? WHERE code = ?`).bind(data.user.id, code).run();
  return new Response(
    layout(data.user, "Paired", body(`Paired “${pair.device || "this PC"}”. The game picks it up within a few seconds.`), {
      accent: data.user.accent,
    }),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}
