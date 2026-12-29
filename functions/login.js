import { verifyPassword, sessionCookie } from "./_lib/auth.js";
import { fail, sameOrigin, rateLimit, clientKey, userByHandle } from "./_lib/db.js";
import { layout, esc, redirect } from "./_lib/html.js";

function form(handle = "") {
  return `
<form class="filters formstack" method="post" style="max-width:420px">
  <label class="field"><span>Handle</span>
    <input name="handle" required value="${esc(handle)}" autocomplete="username"></label>
  <label class="field"><span>Password</span>
    <input name="password" type="password" required autocomplete="current-password"></label>
  <div class="filters__foot"><span></span><button class="btn" type="submit">Sign in</button></div>
</form>`;
}

export async function onRequestGet({ data }) {
  return new Response(
    layout(
      data.user,
      "Sign in",
      `<header class="pagehead"><p class="kicker">Welcome back</p><h1>Sign in</h1></header>${form()}
      <p class="hint">No account? <a href="/join">Create one</a>.</p>`
    ),
    { headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

export async function onRequestPost({ request, env, data }) {
  if (!sameOrigin(request)) return fail(403, "bad origin");
  if (!(await rateLimit(env, clientKey(request, "login"), 15, 60_000))) {
    return fail(429, "too many attempts, wait a minute");
  }

  const body = Object.fromEntries((await request.formData()).entries());
  const handle = String(body.handle || "").trim().toLowerCase();
  const password = String(body.password || "");

  const user = await userByHandle(env, handle);
  const ok = user && (await verifyPassword(password, user.pw_hash));
  if (!ok) {
    return new Response(
      layout(data.user, "Sign in", `<header class="pagehead"><h1>Sign in</h1></header>
      <p class="chip chip--bad">Wrong handle or password.</p>${form(handle)}`),
      { status: 401, headers: { "content-type": "text/html; charset=utf-8" } }
    );
  }

  const session = crypto.randomUUID().replace(/-/g, "");
  await env.DB.prepare(`INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)`)
    .bind(session, user.id, Date.now() + 30 * 24 * 3600 * 1000)
    .run();

  return redirect("/", { "set-cookie": sessionCookie(session) });
}
