# outpace-site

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

## Tests

    python -m pytest -q
