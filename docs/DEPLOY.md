# Deploying with accounts

GitHub Pages serves files and nothing else, so accounts, pairing and run intake
run on **Cloudflare Pages Functions**. That means the site moves to Cloudflare
Pages and GitHub Pages is retired. The domain is already on Cloudflare, which
makes this one CNAME instead of nine records.

Do this once, in order. Roughly ten minutes.

## 1. Sign wrangler in

    wrangler login

A browser opens; approve it. Check with `wrangler whoami`.

## 2. Create the database

    wrangler d1 create outpace

It prints a `database_id`. Put that value in `wrangler.toml` where it currently
says `local`, then load the schema:

    wrangler d1 execute outpace --remote --file=schema.sql

## 3. Create the Pages project

    wrangler pages project create outpace

Then in the Cloudflare dashboard: **Workers & Pages → outpace → Settings →
Functions → D1 database bindings** → add binding named exactly `DB` pointing at
`outpace`, for both Production and Preview.

## 4. First deploy

    python build.py --host https://outpace.rip
    wrangler pages deploy site --project-name outpace

## 5. Move the domain

In the Pages project: **Custom domains → Set up a domain → outpace.rip**, and
the same for `www.outpace.rip`.

Then in DNS, delete the nine GitHub records and keep only what Cloudflare added
(a `CNAME` to `outpace.pages.dev`, flattened at the apex). You can turn the proxy
back on now — it is fine and desirable with Pages.

## 6. Retire GitHub Pages

Repo → Settings → Pages → remove the custom domain. The workflow in
`.github/workflows/pages.yml` now deploys with wrangler instead, so push-to-deploy
keeps working. Add two repository secrets for it:

- `CLOUDFLARE_API_TOKEN` — a token with *Cloudflare Pages: Edit* and *D1: Edit*
- `CLOUDFLARE_ACCOUNT_ID` — from the dashboard URL or `wrangler whoami`

## Checks after the switch

- `https://outpace.rip/join` renders a signup form.
- Sign up, pair a code, drive a run, see it on the profile.
- `https://outpace.rip/u/yourhandle` is public.
- Settings → Unlisted hides the profile from strangers.

## Rolling back

Delete the custom domain from the Pages project and re-add it in GitHub Pages
settings, then restore the DNS records from `docs/DNS.md`.
