> **Retired.** This described GitHub Pages. outpace.rip is a custom domain on the
> Cloudflare Pages project now, and Cloudflare manages its records. See `DEPLOY.md`.

# Putting this on a domain

> **This site is `outpace.rip`.** The account is Porkbun, the canonical form is
> the apex, and `www` CNAMEs to `colinj300.github.io` so it redirects in.
> Nothing else needs a record.


Order matters: GitHub has to know the domain before DNS moves, or you get a
certificate warning and a redirect loop.

## 1. Repo settings

- Settings → Pages → Source: **GitHub Actions**.
- Settings → Pages → Custom domain: type the domain, Save.
- Wait for "DNS check successful" to appear next to it. If it never does, the
  records below are wrong, not the domain.

## 2. DNS at the registrar

Apex (`example.com`):

| Type  | Name | Value                 |
|-------|------|-----------------------|
| A     | @    | 185.199.108.153       |
| A     | @    | 185.199.109.153       |
| A     | @    | 185.199.110.153       |
| A     | @    | 185.199.111.153       |
| AAAA  | @    | 2606:50c0:8000::153   |
| AAAA  | @    | 2606:50c0:8001::153   |
| AAAA  | @    | 2606:50c0:8002::153   |
| AAAA  | @    | 2606:50c0:8003::153   |

`www` or any other subdomain:

| Type  | Name  | Value              |
|-------|-------|--------------------|
| CNAME | www   | `<user>.github.io` |

Turn **off** any registrar-level URL redirect or "parking" record first — they
shadow the records above and the check will keep failing.

## 3. Enforce HTTPS

Back in Settings → Pages, tick **Enforce HTTPS** once the certificate is issued.
That can take a few minutes after the first successful check. Until then the
domain serves over http.

## 4. Keep the CNAME file out of git

Pages writes `CNAME` into the deployed artifact, not the repo, so nothing to
commit. Don't add one by hand.

## If it breaks

- `DNS check unsuccessful` — the records are missing, proxied by Cloudflare, or
  a `www` redirect is live. Cloudflare proxy must be **DNS only** (grey cloud)
  for GitHub to issue the certificate; you can turn it back on afterwards.
- Certificate loops on `www` — remove the old `www` CNAME or the redirect rule.
- Nothing loads at all — Pages → Source is probably still "Deploy from a branch"
  instead of "GitHub Actions", so the workflow never ran.

## Apex vs www

Apex needs the four A and four AAAA records and is the one people type. `www`
needs one CNAME. Pick one as canonical in Settings → Pages and let GitHub
redirect the other; serving both without a canonical makes the certificate
flaky.

## What the domain does not do

It is an address, not a server. The pages are built by the Action on every push
and served by Pages. If the Action fails, the last good deploy keeps showing
until it is fixed — check the Actions tab after a push rather than assuming.
