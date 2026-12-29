import { hashPassword, sessionCookie } from "./_lib/auth.js";
import { json, fail, sameOrigin, rateLimit, clientKey, handleAvailable, userByHandle } from "./_lib/db.js";
import { layout, esc, redirect } from "./_lib/html.js";

function form(body) {
  return `
<form class="filters formstack" method="post" style="max-width:520px">
  <label class="field"><span>Handle</span>
    <input name="handle" id="handle" required minlength="3" maxlength="20" pattern="[a-z0-9_]+"
      value="${esc(body.handle || "")}" placeholder="slipstream" autocomplete="username"></label>
  <p class="hint" style="margin:-6px 0 0">Lowercase letters, numbers and _. This is your address: /u/handle</p>
  <label class="field"><span>Display name</span>
    <input name="name" required maxlength="40" value="${esc(body.name || "")}" placeholder="Ash"></label>
  <label class="field"><span>Password</span>
    <input name="password" type="password" required minlength="10" autocomplete="new-password"></label>
  <p class="hint" style="margin:-6px 0 0">Ten characters or more. No reset flow yet, so pick something you keep.</p>
  <div class="filters__foot"><span></span><button class="btn" type="submit">Create account</button></div>
</form>`;
}

export async function onRequestGet({ data }) {
  return new Response(
    layout(
      data.user,
      "Create an account",
      `<header class="pagehead"><p class="kicker">Join</p><h1>Create an account</h1>
      <p class="pagehead__note">One account per driver. You pair the game to it once, and runs land here on their own.</p></header>
      ${form({})}
      <p class="hint">Already have one? <a href="/login">Sign in</a>.</p>`,
      { description: "Create an Outpace account and start publishing runs." }
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export async function onRequestPost({ request, env, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!(await rateLimit(env, clientKey(request, "join"), 10, 60_000))) {
    return fail(429, "too many signups from here, try again shortly");
  }

  const body = Object.fromEntries((await request.formData()).entries());
  const handle = String(body.handle || "").trim().toLowerCase();
  const name = String(body.name || "").trim();
  const password = String(body.password || "");

  const complain = (message) =>
    new Response(
      layout(data.user, "Create an account", `<header class="pagehead"><h1>Create an account</h1></header>
      <p class="chip chip--bad">${esc(message)}</p>${form({ handle, name })}`),
      { status: 400, headers: { "content-type": "text/html; charset=utf-8" } }
    );

  if (!(await handleAvailable(env, handle))) return complain("That handle is taken or reserved.");
  if (name.length < 1) return complain("Give yourself a display name.");
  if (password.length < 10) return complain("Use at least ten characters for the password.");
  if (await userByHandle(env, handle)) return complain("That handle went while you were typing.");

  const { salt, hash } = await hashPassword(password);
  const id = crypto.randomUUID().replace(/-/g, "");
  await env.DB.prepare(
    `INSERT INTO users (id, handle, name, pw_salt, pw_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(id, handle, name, salt, hash, Date.now())
    .run();

  const session = crypto.randomUUID().replace(/-/g, "");
  await env.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`)
    .bind(session, id, Date.now() + 30 * 24 * 3600 * 1000)
    .run();

  return redirect("/settings?welcome=1", { "set-cookie": sessionCookie(session) });
}

export { json };
