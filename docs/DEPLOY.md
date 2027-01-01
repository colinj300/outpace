# Deploying

The site is Cloudflare Pages with Functions and a D1 database, project `outpace`,
production branch `main`.

    python tools/deploy.py --dry-run     check everything here, touch nothing live
    python tools/deploy.py

It works on Windows, macOS and Linux and stops at the first failure:

1. build, unit tests, the whole site offline, link check
2. back up the live database to `backups/`
3. apply new migrations to it
4. deploy
5. read-only checks on <https://outpace.rip>

It needs Python 3.12 with `requirements.txt`, Node 22, and wrangler
(`npm i -g wrangler`, then `wrangler login`; `wrangler whoami` shows who you are).

If step 5 fails the new version is already live. Roll back in the dashboard:
Workers & Pages, outpace, Deployments, the previous one, Rollback. The older site
runs on the newer database, so leave that alone.

## Pushing to GitHub

This is the normal way: push to `main`, and a few minutes later it is live.
`.github/workflows/pages.yml` runs the same checks and deploys when the secrets
`CLOUDFLARE_API_TOKEN` (Cloudflare Pages: Edit, D1: Edit) and
`CLOUDFLARE_ACCOUNT_ID` exist. Without them it only builds.

## From nothing

    wrangler d1 create outpace            put the id in wrangler.toml
    wrangler d1 execute outpace --remote --file=schema.sql
    wrangler pages project create outpace

Then add the D1 binding `DB` for Production in the project's settings, run
`deploy.py`, and add `outpace.rip` and `www.outpace.rip` under Custom domains.

## Cloudflare settings worth knowing

- Web Analytics injects a script into pages. The content security policy blocks
  it, which shows as a console error; turn it off under Web Analytics to be rid
  of that.
- Do not set `LB_BASE` or `STEAM_BASE` on the project. They are for tests and are
  ignored unless they are loopback addresses.
