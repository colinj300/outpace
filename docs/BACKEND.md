# Backend notes

What the server promises, what it does not, and how to run it. Deploying is in
`DEPLOY.md`.

## Reading the leaderboard

`functions/_lib/nohesi.js` is the only place that talks to No Hesi.

| Age of our copy | What a visitor gets |
|---|---|
| under 2 min (tiers 10 min) | the copy, no upstream call |
| up to 1 h | the copy at once, one refresh behind it |
| up to 7 days | waits 2 s for a new answer, then the copy |
| none | waits up to 6 s |

Errors, timeouts and answers of the wrong shape never replace a good copy. After
four failures in a row an instance stops asking for 10 seconds. "No such driver"
is remembered for a minute in memory, not in D1, so made-up names cannot use up
the free plan's 100,000 written rows a day.

`/scores?name=` does not filter: it returns the whole board. There is no history
endpoint. Each new best we see goes into `scores`, so history starts the day this
was deployed and holds successive bests per map, not every run.

## Who owns a name

- Claiming is open until somebody proves the name through Steam. The server
  compares the SteamID that Steam confirms with the one on the leaderboard row.
- After that only PCs that signed in hold it. Others get a 409 and a link.
  PCs that held the name without proof lose their token at that moment.
- A PC holds one token. Claiming again replaces it.

The weak spot is somebody sending you **their** link. Signing in would link your
name to their PC. Against that: the page says whose name and which PC, refuses
when the link was made on another network (same /24 or /64), asks for a tick when
it cannot tell (one side IPv4, the other IPv6), and only the browser that pressed
the button can finish. Somebody on your own network can still fool you. If it
happens, sign in from your own PC and tick "unlink the other PCs".

A driver whose browser uses a VPN and whose game does not is refused too. Turning
the VPN off for that minute is the way through.

Install ids made by overlay 4.7 and older came from a clock-seeded generator. Who
guesses one could claim as that PC. New ids are random.

## What a run is worth

The overlay signs each upload: `X-Outpace-Sig = hex(HMAC-SHA256(token, ts + "\n" + body))`.
That shows the body was not changed on the way, came from a linked PC, and is not
an old upload replayed. It does not show that the run was driven: the overlay is
open and its owner has the key. Uploads without a signature (4.7) are accepted and
marked `signed = 0`.

Flags, stored on the run and kept out of the feed, home and paces:

| Flag | Meaning |
|---|---|
| `time` | longer than 11 minutes (runs end at ten) |
| `speed` | averages over 432 km/h |
| `future` | dated more than ten minutes ahead |
| `curve_order` | distance, time or score goes backwards |
| `curve_end` | the curve does not end near the peak |
| `board` | over five times the driver's best on that map, and over a tenth of the map record |
| `record` | over 1.25 times the map's top score |

The last two are loose because a run reaches us before the board shows it.
Flags catch mistakes and lazy fakes, not a careful one.

## Moderation

`python tools/moderate.py --remote flagged`, then `hide`, `unhide`, `clear`,
`unlink`, `unverify`, `delist`. Every change is a dry run until `--yes`.

## Schema changes

`schema.sql` is for a new database. The live one is changed by `migrations/`:

    wrangler d1 migrations apply outpace --remote

D1 remembers which files ran, so repeating it is safe. `0001` is the 4.7 schema
and changes nothing live; `0002` adds the 4.8 columns and tables. Migrate before
deploying: the 4.7 site runs on the new schema, the 4.8 site does not run on the
old one. For the next change add `0003_*.sql`, make the same change in
`schema.sql`, and add its name to the list at the end of that file. A test
compares the two.

## Backups

`python tools/backup.py --remote` exports, loads the file to prove that it
restores, and keeps the last 14. `.github/workflows/backup.yml` does the same each
night, encrypted, once `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and
`BACKUP_PASSPHRASE` are set as secrets. Without them it does nothing.

## Tests

    python -m pytest -q
    python tools/test_api.py --rig

`--rig` starts stand-ins for the leaderboard and Steam, upgrades a 4.7 database
and tests the site on it. `LB_BASE` and `STEAM_BASE` point the site at stand-ins
and are ignored unless they are loopback addresses.

## Page cache

Public pages are the same for everyone, so `_middleware.js` keeps each one in
Cloudflare's edge cache for 30 seconds per location. The key holds the asset
stamp, so a deploy is never served old pages. Error pages, `/verify`, the API and
a rankings page that is still filling in are never kept.
