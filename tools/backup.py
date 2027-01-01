"""Export D1 to a dated SQL file, and prove that the file restores.

    python tools/backup.py --remote              backups/outpace-YYYYMMDD-HHMMSS.sql
    python tools/backup.py --remote --keep 30
    python tools/backup.py --local               the database `wrangler d1 execute --local` uses

The file holds token hashes and SteamIDs. Keep it private: backups/ is ignored
by git. To restore: wrangler d1 create a new database, `wrangler d1 execute NEW
--remote --file=...`, then point wrangler.toml at it. For a mistake made in the
last days, `wrangler d1 time-travel restore outpace` is quicker.
"""

import argparse
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import d1  # noqa: E402
from rig import ROOT, environment, wrangler  # noqa: E402

MUST_HAVE = ("profiles", "installs", "runs", "paces")


def verify(path: Path) -> dict:
    """Load the dump into memory and count. Raises if it does not restore."""
    db = sqlite3.connect(":memory:")
    try:
        db.executescript(path.read_text(encoding="utf-8"))
        tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")]
        missing = [t for t in MUST_HAVE if t not in tables]
        if missing:
            raise ValueError(f"missing tables: {missing}")
        return {t: db.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tables}
    finally:
        db.close()


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    d1.add_target(parser)
    parser.add_argument("--out", type=Path, default=ROOT / "backups")
    parser.add_argument("--keep", type=int, default=14, help="older files beyond this many are deleted, 0 keeps all")
    args = parser.parse_args(argv)
    if args.persist_to:
        parser.error("wrangler exports only the default local database")

    args.out.mkdir(parents=True, exist_ok=True)
    path = args.out.resolve() / f"outpace-{time.strftime('%Y%m%d-%H%M%S', time.gmtime())}.sql"
    done = subprocess.run([*wrangler(), "d1", "export", "outpace", *d1.target(args), f"--output={path}"],
                          cwd=ROOT, env=environment())
    if done.returncode or not path.exists():
        print("the export failed")
        return 1
    try:
        counts = verify(path)
    except (sqlite3.Error, ValueError) as error:
        print(f"the export does not restore: {error}")
        return 1
    print(f"{path} ({path.stat().st_size / 1e6:.1f} MB) restores:", ", ".join(f"{k} {v}" for k, v in counts.items()))
    if args.keep > 0:
        for old in sorted(args.out.glob("outpace-*.sql"))[:-args.keep]:
            old.unlink()
    return 0


if __name__ == "__main__":
    sys.exit(main())
