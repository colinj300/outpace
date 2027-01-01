"""Everything the site needs to run offline, started and stopped together.

    python tools/rig.py          fresh local site on a free port, until Ctrl+C

A stand-in leaderboard, a stand-in Steam, a throwaway D1 and `wrangler pages
dev`. Nothing here talks to Cloudflare. The database starts as the 4.7 schema
with a few rows and is migrated, so every run also tests the upgrade.
"""

from __future__ import annotations

import contextlib
import os
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD_TOKEN = "op_" + "ab" * 24  # a 4.7 install that existed before the upgrade


def wrangler() -> list:
    """The command, as something subprocess can start on Windows too."""
    found = shutil.which("wrangler")
    if found:
        return [found]
    npx = shutil.which("npx")
    if npx:
        return [npx, "--yes", "wrangler@4"]
    raise SystemExit("wrangler is not installed: npm i -g wrangler")


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def environment() -> dict:
    return {**os.environ, "WRANGLER_SEND_METRICS": "false", "CI": "1", "NO_COLOR": "1"}


def run(args, **kwargs):
    return subprocess.run(args, cwd=ROOT, env=environment(), check=True, **kwargs)


def old_rows() -> str:
    """What a 4.7 database holds: a profile, a linked PC, a run and a pace."""
    import hashlib

    token = hashlib.sha256(OLD_TOKEN.encode()).hexdigest()
    curve = '[{"d":0,"s":0},{"d":2000,"s":300000},{"d":4000,"s":700000}]'
    return f"""
INSERT INTO profiles (name, display, steamid, created_at, updated_at) VALUES ('vex', 'vex', '', 1, 1);
INSERT INTO installs (id, name, token_hash, created_at) VALUES ('old-install-47', 'vex', '{token}', 1);
INSERT INTO runs (id, name, ts, car, track, peak, dist, time, session, curve, created_at)
  VALUES ('oldrun', 'vex', 1790000000000, 'nohesi_bmw_z4', 'nohesi_415', 700000, 4000, 120, 'combo', '{curve}', 1);
INSERT INTO paces (code, name, map, best, time, curve, created_at)
  VALUES ('BCDFGH', 'vex', 'nohesi_415', 700000, 120, '{curve}', 1);
INSERT INTO lb_cache (key, body, fetched_at) VALUES ('/scores/old', '{{}}', 1);
"""


def make_database(state: Path) -> Path:
    """4.7 schema, some rows, then the migrations twice. Returns the sqlite file."""
    quiet = {"stdout": subprocess.PIPE, "stderr": subprocess.STDOUT}
    with tempfile.TemporaryDirectory() as tmp:
        seed = Path(tmp) / "seed.sql"
        seed.write_text((ROOT / "migrations" / "0001_baseline.sql").read_text(encoding="utf-8") + old_rows(),
                        encoding="utf-8")
        where = ["--local", "--persist-to", str(state)]
        try:
            run([*wrangler(), "d1", "execute", "outpace", *where, f"--file={seed}"], **quiet)
            for _ in range(2):
                run([*wrangler(), "d1", "migrations", "apply", "outpace", *where], **quiet)
        except subprocess.CalledProcessError as error:
            raise SystemExit((error.stdout or b"").decode("utf-8", "replace")) from error
    for file in state.rglob("*.sqlite"):
        with contextlib.closing(sqlite3.connect(file)) as db:
            if db.execute("SELECT 1 FROM sqlite_master WHERE name = 'verifications'").fetchone():
                return file
    raise SystemExit("the local database did not appear")


def stop(process) -> None:
    if process.poll() is not None:
        return
    if os.name == "nt":  # wrangler starts workerd, which has to go too
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], capture_output=True)
    else:
        with contextlib.suppress(ProcessLookupError):
            os.killpg(process.pid, 15)
    with contextlib.suppress(subprocess.TimeoutExpired):
        process.wait(10)


@contextlib.contextmanager
def rig():
    """Yields {base, board, steam, db}."""
    state = Path(tempfile.mkdtemp(prefix="outpace-rig-"))
    log = open(state / "wrangler.log", "w", encoding="utf-8")
    group = {"start_new_session": True} if os.name != "nt" else {}
    board, steam, port = free_port(), free_port(), free_port()
    started = []
    try:
        db = make_database(state)
        for script, number in (("mock_upstream.py", board), ("fake_steam.py", steam)):
            started.append(subprocess.Popen([sys.executable, str(ROOT / "tools" / script), str(number)], **group))
        started.append(subprocess.Popen(
            [*wrangler(), "pages", "dev", "site", "--port", str(port), "--persist-to", str(state),
             "-b", f"LB_BASE=http://127.0.0.1:{board}", f"STEAM_BASE=http://127.0.0.1:{steam}"],
            cwd=ROOT, env=environment(), stdin=subprocess.DEVNULL, stdout=log, stderr=log, **group))
        base = f"http://127.0.0.1:{port}"
        for _ in range(90):
            try:
                urllib.request.urlopen(base + "/robots.txt", timeout=5).read()
                break
            except (urllib.error.URLError, OSError):
                time.sleep(1)
        else:
            log.flush()
            raise SystemExit((state / "wrangler.log").read_text(encoding="utf-8")[-3000:])
        yield {"base": base, "board": f"http://127.0.0.1:{board}", "steam": f"http://127.0.0.1:{steam}", "db": str(db),
               "log": str(state / "wrangler.log")}
    finally:
        for process in reversed(started):
            stop(process)
        log.close()
        shutil.rmtree(state, ignore_errors=True)


if __name__ == "__main__":
    with rig() as site:
        print(site, flush=True)
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass
