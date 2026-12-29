# outpace-site

**Intended address: https://outpace.rip**

Stats scrapbook for Outpace. Static site, generated from local JSON, deployed to
GitHub Pages.

The live overlay stays in the game. This is the place your runs pile up into a
shape — cards, run pages, progression, badges — and nothing here talks to the
game or the tracker.

## How it works

- `data/` holds plain JSON. `data/runs.json` is the whole database.
- `build.py` reads it, derives everything, and writes `site/`.
- `serve.py` runs a local preview.
- `.github/workflows/pages.yml` builds and publishes on every push to `main`.

No server, no database, no runtime. That is deliberate: it means the only
running costs are a domain and the free plan.

## Accounts and the overlay

`functions/` is the backend: signup, sign-in, device pairing, run intake and the
per-user pages. It runs on Cloudflare Pages Functions with D1 (SQLite) and needs
no server of its own.

Pairing is a six-character code: the overlay shows it, you type it at
`/pair` while signed in, and the overlay receives a device token. From then on
the app appends finished runs to `tracker/publish-queue.jsonl` and the tracker's
publish thread posts them. The app never opens a socket.

Local backend:

    npm i -g wrangler
    wrangler d1 execute outpace --local --file=schema.sql --persist-to .wrangler/state
    wrangler pages dev site --port 8788 --persist-to .wrangler/state
    python tools/test_api.py

Live deployment, including moving the domain off GitHub Pages: `docs/DEPLOY.md`.

## Publish runs from the app

Outpace writes `outpace-backup.txt` next to itself (Settings, Data, Export
backup). Point the importer at it:

    python publish.py --backup "C:\...\assettocorsa\apps\lua\Outpace\outpace-backup.txt"
    git add data && git commit -m "runs" && git push

Only the `#hist` section is used: one record per run. Peaks that also appear in
`#pbs` keep their curve, so PB runs get a page with a graph and everything else
is numbers only.

`--dry-run` prints what would be added without touching anything.

## Local preview

    python serve.py          # http://127.0.0.1:8000

## Domain

See `docs/DNS.md`. Short version: add the domain in the repo's Pages settings
first, and only then touch DNS.

## Privacy

Pages from a private repo needs a paid GitHub plan. On the free plan the repo is
public, so the run data and the git history of it are public and searchable even
if the site is unlisted. `data/profile.json` has `"public": false` for the
unlisted case — it hides the profile from `index.html` navigation, it does not
hide the repo.

## Design

`assets/style.css` is the whole design system: tokens for colour, type, spacing
and motion at the top, then components. `styleguide.html` renders the tokens and
controls from the same CSS, so decisions are visible rather than folk memory.
Nobody has to guess what a chip is for.

House rules:

- One hue from the profile drives every accent; everything else is neutral.
- Every interactive element has hover, active and `:focus-visible` states.
- Motion is decorative only and fully disabled under `prefers-reduced-motion`.
- The page reads and works with JavaScript off; JS adds counting, filtering and
  copy-to-clipboard, nothing essential.
- Contrast targets 4.5:1 for body text. Avoid colour alone as a signal: pair it
  with a sign or a word.

## Tests

    python -m pytest -q
