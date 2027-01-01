import json
import re
import sqlite3
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import build  # noqa: E402
import publish  # noqa: E402
from lib import model, stats  # noqa: E402


def write_run(ts, car="bmw_z4", track="srp_shutoko", peak=100_000, dist=1000, time=60, session="clean", curve=None):
    return {
        "id": f"t{ts}",
        "ts": ts,
        "car": car,
        "track": track,
        "peak": peak,
        "dist": dist,
        "time": time,
        "pct": 100,
        "session": session,
        "slot": 1 if session == "clean" else 2,
        "curve": curve or [{"d": 0, "s": 0, "t": 0}, {"d": dist, "s": peak, "t": time}],
        "tags": [],
        "note": "",
    }


@pytest.fixture()
def data_dir(tmp_path):
    (tmp_path / "profile.json").write_text(json.dumps({"handle": "test", "name": "Test", "accent": 200}))
    (tmp_path / "tags.json").write_text(json.dumps({"cars": {"bmw_z4": {"name": "BMW Z4"}},
                                                    "tracks": {"srp_shutoko": {"name": "Shutoko"}},
                                                    "tags": {"night": "night"}}))
    runs = [
        write_run("2026-01-01T10:00:00", peak=100_000),
        write_run("2026-01-02T10:00:00", peak=150_000, curve=[
            {"d": 0, "s": 0, "t": 0}, {"d": 500, "s": 120_000, "t": 30},
            {"d": 1000, "s": 150_000, "t": 60}]),
        write_run("2026-01-03T10:00:00", peak=90_000, session="combo"),
    ]
    (tmp_path / "runs.json").write_text(json.dumps(runs))
    return tmp_path


def test_annotate_sets_delta_and_record():
    runs = [write_run("2026-01-01T10:00:00", peak=100), write_run("2026-01-02T10:00:00", peak=150),
            write_run("2026-01-03T10:00:00", peak=120)]
    stats.annotate(runs)
    assert runs[0]["delta"] == 0 and runs[0]["record"] is True
    assert runs[1]["delta"] == 50 and runs[1]["record"] is True
    assert runs[1]["pct"] == 150
    assert runs[2]["delta"] == -30 and runs[2]["record"] is False
    assert runs[2]["pct"] == 80


def test_segments_find_the_biggest_window():
    runs = [write_run("2026-01-01T10:00:00", curve=[
        {"d": 0, "s": 0, "t": 0}, {"d": 250, "s": 90, "t": 10},
        {"d": 500, "s": 40, "t": 20}, {"d": 750, "s": 300, "t": 30}], dist=750)]
    found = stats.segments(runs, 500)
    assert found, "expected a window"
    best = max(found, key=lambda r: r["gain"])
    assert best["gain"] == 210 and best["from"] == 250


def test_calendar_is_contiguous():
    runs = [write_run("2026-01-02T10:00:00"), write_run("2026-01-02T11:00:00")]
    cells = stats.calendar(runs, days=400)
    assert len(cells) >= 30
    counts = {c["key"]: c["count"] for c in cells}
    assert counts["2026-01-02"] == 2
    days = [(b["date"] - a["date"]).days for a, b in zip(cells, cells[1:])]
    assert set(days) == {1}


def test_sanity_flags_impossible_pace():
    runs = [write_run(f"2026-01-{d:02d}T10:00:00", peak=10_000 + d * 1_000, time=60) for d in range(1, 12)]
    runs.append(write_run("2026-01-20T10:00:00", peak=900_000, time=10))
    stats.annotate(runs)
    flagged = stats.sanity(runs)
    assert any(r["id"] == "t2026-01-20T10:00:00" for r, _ in flagged)


def test_sanity_ignores_steady_runs():
    runs = [write_run(f"2026-01-{d:02d}T10:00:00", peak=12_000, time=60) for d in range(1, 9)]
    stats.annotate(runs)
    assert stats.sanity(runs) == []


def test_loader_escapes_and_normalises(tmp_path):
    runs = [write_run("2026-01-01T10:00:00")]
    runs[0]["note"] = "<script>alert(1)</script>"
    (tmp_path / "runs.json").write_text(json.dumps(runs))
    data = model.load(tmp_path)
    assert data.runs[0]["session"] == "clean"
    html = build.EMPTY_PROFILE and __import__("lib.render", fromlist=["render"]).esc("<b>")
    assert html == "&lt;b&gt;"


def test_publish_parses_backup(tmp_path):
    backup = tmp_path / "outpace-backup.txt"
    backup.write_text(
        "OUTPACE 1\n#pbs\nbmw_z4|srp_shutoko#1\n150000\n0,0,0;500,75000,30;1000,150000,60\n"
        "\n#manual\n\n#hist\n"
        "bmw_z4|srp_shutoko#1\t150000\t1000\t60\t120\t1767225600\n"
        "bmw_z4|srp_shutoko#1\t120000\t800\t50\t100\t1767225700\n"
        "\n#stats\n\n#end\n",
        encoding="utf-8",
    )
    runs, bests = publish.convert(backup)
    assert len(runs) == 2
    assert bests["bmw_z4|srp_shutoko#1"]["best"] == 150_000
    assert runs[0]["pb"] is True and len(runs[0]["curve"]) == 3
    assert runs[1]["pb"] is False and runs[1]["curve"] == []
    assert runs[0]["session"] == "clean"


def test_publish_dedupes(tmp_path):
    existing = [write_run("2026-01-01T10:00:00", peak=500)]
    fresh = [dict(write_run("2026-01-01T10:00:00", peak=500)), write_run("2026-01-02T10:00:00", peak=600)]
    assert len(publish.existing_ids(existing, fresh)) == 1


def test_publish_rejects_rubbish(tmp_path):
    bad = tmp_path / "nope.txt"
    bad.write_text("hello")
    with pytest.raises(publish.BackupError):
        publish.convert(bad)


def test_build_outputs_pages_and_clean_links(data_dir, tmp_path):
    out = tmp_path / "site"
    result = build.build(data_dir, out)
    assert result["runs"] == 3
    assert (out / "demo.html").exists()
    assert not (out / "index.html").exists()  # "/" is a function
    assert (out / f"run-{build.slug('t2026-01-01T10:00:00')}.html").exists()
    assert (out / "assets" / "style.css").exists()
    assert build.check_links(out) == []


def test_build_escapes_notes(data_dir, tmp_path):
    runs = json.loads((data_dir / "runs.json").read_text())
    runs[0]["note"] = "<b>bold</b> & <script>x</script>"
    (data_dir / "runs.json").write_text(json.dumps(runs))
    out = tmp_path / "site"
    build.build(data_dir, out)
    page = (out / f"run-{build.slug(runs[0]['id'])}.html").read_text(encoding="utf-8")
    assert "&lt;b&gt;bold&lt;/b&gt;" in page
    assert "<script>x</script>" not in page


def test_empty_data_still_builds(tmp_path):
    result = build.build(tmp_path, tmp_path / "site")
    assert result["runs"] == 0
    assert (tmp_path / "site" / "demo.html").exists()


def test_sitemap_and_robots_hold_live_pages_only(data_dir, tmp_path):
    out = tmp_path / "site"
    build.build(data_dir, out, "https://outpace.rip")
    found = re.findall(r"<loc>([^<]+)</loc>", (out / "sitemap.xml").read_text(encoding="utf-8"))
    assert "https://outpace.rip/rankings" in found
    assert not [u for u in found if "run-" in u or "demo" in u or "garage" in u]
    assert "Sitemap: https://outpace.rip/sitemap.xml" in (out / "robots.txt").read_text(encoding="utf-8")


def test_every_demo_page_is_noindex_twice(data_dir, tmp_path):
    """In the page, and in the header rules."""
    out = tmp_path / "site"
    build.build(data_dir, out)
    rules = [line.rstrip("*") for line in (out / "_headers").read_text(encoding="utf-8").splitlines()
             if line.startswith("/") and line != "/*"]
    for file in out.glob("*.html"):
        assert 'name="robots" content="noindex"' in file.read_text(encoding="utf-8"), file.name
        if file.name != "404.html":
            assert any(f"/{file.stem}".startswith(rule) for rule in rules), file.name


def test_static_and_function_headers_agree():
    static = (build.ROOT / "static" / "_headers").read_text(encoding="utf-8")
    middleware = (build.ROOT / "functions" / "_middleware.js").read_text(encoding="utf-8")
    rules = re.search(r"const CSP = \[(.*?)\n\]", middleware, re.S)[1]
    assert "; ".join(re.findall(r'"([^"]+)"', rules)) == re.search(r"Content-Security-Policy: (.+)", static)[1]


def test_stamp_follows_the_assets(tmp_path):
    (tmp_path / "a.css").write_text("one")
    first = build.asset_stamp(tmp_path)
    assert first == build.asset_stamp(tmp_path)
    (tmp_path / "a.css").write_text("two")
    assert build.asset_stamp(tmp_path) != first


def test_link_check_finds_a_dead_link(tmp_path):
    (tmp_path / "a.html").write_text('<a href="/rankings?x=1">ok</a><a href="/u/h4">ok</a><a href="/gone">no</a>')
    assert build.check_links(tmp_path) == ["a.html -> /gone"]


def columns(db):
    names = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'table' "
                                      "AND name NOT LIKE 'sqlite_%' AND name != 'd1_migrations'")]
    return {n: sorted(r[1:6] for r in db.execute(f"PRAGMA table_info({n})")) for n in names}


def indexes(db):
    return {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'index' AND sql IS NOT NULL")}


def test_schema_and_migrations_give_the_same_database():
    fresh, old = sqlite3.connect(":memory:"), sqlite3.connect(":memory:")
    schema = (build.ROOT / "schema.sql").read_text(encoding="utf-8")
    fresh.executescript(schema)
    files = sorted((build.ROOT / "migrations").glob("*.sql"))
    for file in files:
        old.executescript(file.read_text(encoding="utf-8"))
    assert columns(fresh) == columns(old) and indexes(fresh) == indexes(old)
    # a fresh database must not be migrated again
    assert [r[0] for r in fresh.execute("SELECT name FROM d1_migrations ORDER BY name")] == [f.name for f in files]


def test_schema_refuses_an_old_database():
    """Running schema.sql on the live 4.7 database must not mark it as migrated."""
    old = sqlite3.connect(":memory:")
    old.executescript((build.ROOT / "migrations" / "0001_baseline.sql").read_text(encoding="utf-8"))
    with pytest.raises(sqlite3.OperationalError):
        old.executescript((build.ROOT / "schema.sql").read_text(encoding="utf-8"))
    assert not old.execute("SELECT 1 FROM sqlite_master WHERE name = 'd1_migrations'").fetchone()
