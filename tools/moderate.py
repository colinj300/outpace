"""Moderation from the command line. Nothing changes without --yes.

    python tools/moderate.py --remote flagged              flagged or hidden runs
    python tools/moderate.py --remote who NAME             a profile and its linked PCs
    python tools/moderate.py --remote hide RUN             out of the feed, home and paces; its page says it is hidden
    python tools/moderate.py --remote unhide RUN
    python tools/moderate.py --remote clear RUN            a flagged run is fine after all
    python tools/moderate.py --remote hide-install ID      hide every run one PC posted (4.8 on)
    python tools/moderate.py --remote unlink ID            revoke a PC's token
    python tools/moderate.py --remote unverify NAME        drop the Steam lock on a name
    python tools/moderate.py --remote delist NAME          stop showing what a driver published
    python tools/moderate.py --remote relist NAME

--local [--persist-to DIR] works on a local database instead.
"""

import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import d1  # noqa: E402

LISTS = {
    "flagged": "SELECT id, name, track, peak, dist, time, flags, hidden, signed, verified, install, "
               "datetime(created_at / 1000, 'unixepoch') AS posted FROM runs "
               "WHERE hidden = 1 OR flags != '[]' ORDER BY created_at DESC LIMIT 100",
    "who": "SELECT p.name, p.listed, p.verified AS name_verified, i.id AS install, i.verified AS pc_verified, "
           "datetime(i.last_seen / 1000, 'unixepoch') AS last_seen, "
           "(SELECT COUNT(*) FROM runs r WHERE r.install = i.id) AS runs "
           "FROM profiles p LEFT JOIN installs i ON i.name = p.name WHERE p.name = '{id}'",
}

# command -> (what to show first, the changes)
PACES = ("DELETE FROM paces WHERE run_id IN (SELECT id FROM runs r WHERE {where}) OR (run_id = '' AND EXISTS "
         "(SELECT 1 FROM runs r WHERE {where} AND r.name = paces.name AND r.track = paces.map AND r.peak = paces.best))")
RUN = "SELECT id, name, track, peak, flags, hidden FROM runs WHERE id = '{id}'"
PC = "SELECT id, name, verified FROM installs WHERE id = '{id}'"
NAME = "SELECT name, listed, verified FROM profiles WHERE name = '{id}'"
CHANGES = {
    "hide": (RUN, [PACES.replace("{where}", "r.id = '{id}'"), "UPDATE runs SET hidden = 1 WHERE id = '{id}'"]),
    "unhide": (RUN, ["UPDATE runs SET hidden = 0 WHERE id = '{id}'"]),
    "clear": (RUN, ["UPDATE runs SET flags = '[]' WHERE id = '{id}'"]),
    "hide-install": ("SELECT id, name, track, peak FROM runs WHERE install = '{id}'",
                     [PACES.replace("{where}", "r.install = '{id}'"),
                      "UPDATE runs SET hidden = 1 WHERE install = '{id}'"]),
    "unlink": (PC, ["DELETE FROM verifications WHERE install = '{id}'", "DELETE FROM installs WHERE id = '{id}'"]),
    "unverify": (NAME, ["UPDATE installs SET verified = 0 WHERE name = '{id}'",
                        "UPDATE profiles SET verified = 0, verified_steamid = '' WHERE name = '{id}'"]),
    "delist": (NAME, ["UPDATE profiles SET listed = 0 WHERE name = '{id}'"]),
    "relist": (NAME, ["UPDATE profiles SET listed = 1 WHERE name = '{id}'"]),
}


def show(rows) -> None:
    for row in rows:
        print("  " + "  ".join(f"{key}={value}" for key, value in row.items()))


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    d1.add_target(parser)
    parser.add_argument("--yes", action="store_true", help="make the change instead of describing it")
    parser.add_argument("command", choices=[*LISTS, *CHANGES])
    parser.add_argument("id", nargs="?", default="")
    args = parser.parse_args(argv)
    # also what keeps quotes out of the SQL
    if args.command != "flagged" and not re.fullmatch(r"[A-Za-z0-9_.\-]{1,48}", args.id):
        parser.error("give a run id, an install id or a name")
    ident = args.id
    if args.command in ("who", "unverify", "delist", "relist"):
        ident = ident.lower()

    if args.command in LISTS:
        rows = d1.query(args, LISTS[args.command].replace("{id}", ident))
        show(rows)
        print(f"{len(rows)} row(s)")
        return 0

    look, changes = CHANGES[args.command]
    rows = d1.query(args, look.replace("{id}", ident))
    if not rows:
        print("nothing matches")
        return 1
    show(rows)
    for sql in changes:
        sql = sql.replace("{id}", ident)
        print(("run:   " if args.yes else "would: ") + sql)
        if args.yes:
            d1.query(args, sql)
    if not args.yes:
        print("nothing was changed, add --yes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
