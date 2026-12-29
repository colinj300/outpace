# Outpace site

**intended address: https://outpace.rip**

Reads the No Hesi leaderboard, keeps your runs, and lets people share a pace for
someone else to race.

There are no passwords. Your **No Hesi name is the identity**. The overlay links
a name to the PC with a per-install secret, and the profile is built from the
public leaderboard: rank, tier, percentile, best per map. Anything extra —
curves, splits, notes — is what the overlay recorded itself, because the
leaderboard does not have it.

## Layout

- `functions/` — the whole backend on Cloudflare Pages Functions with D1.
- `lib/` + `build.py` — the static pages (demo profile, about, styleguide).
- `data/` — static demo data, used for those pages and the share cards.
- `tools/` — harnesses: API checks, a queue test, sample data, link checker.

## How linking works

1. In game: Pace tab, type your No Hesi name, press Link.
2. The app writes `claim-request.json`; the tracker's publish thread posts it to
   `/api/claim`, which reads the leaderboard and returns a device token.
3. Finished runs are appended to `publish-queue.jsonl` and posted in batches.

Sharing a pace: a profile has "Share a pace", which returns a six-character code.
The other driver pastes it into their Pace tab, the overlay resolves it via
`/api/pace` and races that line instead of their own best.

## Local development

    npm i -g wrangler
    wrangler d1 execute outpace --local --file=schema.sql --persist-to .wrangler/state
    wrangler pages dev site --port 8788 --persist-to .wrangler/state
    python tools/test_api.py

`tools/test_api.py` needs network access: claims and profiles read the real
leaderboard.

## Deploying

See `docs/DEPLOY.md`. Screens that depend on the leaderboard degrade to an empty
state when it is unreachable, and responses are cached in D1 for two minutes.

## Notes on the upstream API

The endpoints used are `GET /scores`, `GET /scores/<name>`, and
`GET /ranks/thresholds` on `leaderboard-06nkmjf5r0.nohesi.gg`. They are public
and unversioned, so anything can change without warning; `functions/_lib/nohesi.js`
is the only place that knows the shapes, and everything is coerced there.

Distance on the leaderboard is kilometres, not metres. Scores arrive as large
integers that need `Number` before formatting.
