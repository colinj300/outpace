"""A stand-in for the No Hesi leaderboard, for working offline.

    python tools/mock_upstream.py [port]      default 8790

Shapes were copied from the live API on 2027-01-01, including the parts that
surprise people: /scores ignores unknown filters such as ?name= (it returns the
whole board), /scores?map= lists only drivers whose best anywhere is on that map, and /scores/<name> returns only that driver's single best row.

GET /__ctl?delay=6000&fail=1   slow it down or make it return 500s
          &garbage=1           answer 200 with a web page instead of JSON
          &best=h4:nohesi_415:9000000   give a driver a new best on a map
The answer carries `hits`, the number of leaderboard requests so far.
"""

import json
import random
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

MAPS = ["shuto_revival_project_beta", "nohesi_415", "nohesi_110"]
TIERS = [("Certified", 0, 50), ("Sanctioned", 3, 90), ("Sanctioned", 2, 120), ("Sanctioned", 1, 150),
         ("Ghost", 3, 170), ("Ghost", 2, 190), ("Ghost", 1, 210), ("Licensed", 3, 225), ("Licensed", 2, 240),
         ("Licensed", 1, 250), ("Marked", 1, 265), ("Noticed", 1, 280), ("Listed", 1, 300)]
CARS = ["nohesi_volkswagen_golf_r_mk8", "nohesi_bmw_m4_g82_adro_chris", "nohesi_bmw_z4",
        "nohesituned_toyota_supra_mk4", "ks_porsche_911_gt3_r_2016", "nohesi_audi_rs6_c8"]
KNOWN = ["h4", "moostang", "ifigi", "passive", "htx", "colin_", "pasy", "vex", "brit", "culmination", "clss",
         "jes", "disko35", "kayrolik", "flixxr", "ninj17", "dap", "as4hitman", "comebackdemon", "zxchedits"]
CTL = {"delay": 0, "fail": 0, "garbage": 0}
HITS = {"n": 0}


def make():
    rng = random.Random(7)
    names = KNOWN + [f"driver_{i:03d}" for i in range(280)] + ["averyveryverylongdrivername_32ch"]
    rows = []
    for mi, track in enumerate(MAPS):
        order = names[:] if mi == 0 else rng.sample(names, 200)
        for i, name in enumerate(order):
            score = int(123_971_055_824 * (0.965 ** i) / (1 + mi * 0.8)) + 5011
            when = f"2026-12-{rng.randint(1, 28):02d}T{rng.randint(0, 23):02d}:17:27.244602Z"
            if mi == 1 and i == 2:  # one best set an hour ago
                when = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - 3600))
            row = {
                "avg_speed": rng.randint(120, 262), "camera_type": "First Person Camera",
                "car_model": rng.choice(CARS), "cars_passed": rng.randint(60, 900),
                "combo": round((score / 10) ** 0.5, 3), "created_at": when, "input": rng.randint(0, 2),
                "lives_left": 1, "map": track, "mode": "solo", "nohesi_name": name, "nohesi_pfp": "",
                "prox_combo": 1, "prox_time": 0, "run_distance": rng.randint(3, 43),
                "run_time": rng.randint(60, 600), "score": score, "server": "0.0.0.0:25602",
                "server_name": None, "steam_name": name + " steam", "steam_pfp": "",
                "steamid": str(76561190000000000 + names.index(name)), "team": None, "traffic_type": None,
                "tyre_compound": "GRIP", "updated_at": when,
            }
            if i % 9 == 5:
                mate = order[(i + 3) % len(order)]
                member = {k: row[k] for k in ("avg_speed", "camera_type", "car_model", "cars_passed", "combo",
                                              "input", "lives_left", "nohesi_name", "nohesi_pfp", "prox_combo",
                                              "prox_time", "run_distance", "run_time", "steam_name", "steam_pfp",
                                              "steamid", "tyre_compound")}
                member["individual_score"] = score
                other = dict(member, nohesi_name=mate, steam_name=mate + " steam",
                             steamid=str(76561190000000000 + names.index(mate)),
                             individual_score=int(score * 0.8))
                row.update(mode="team", team=[member, other], prox_combo=1.86, prox_time=444)
            rows.append(row)
    return rows


ROWS = make()


def rank(rows):
    out = []
    for i, row in enumerate(sorted(rows, key=lambda r: -r["score"])):
        pos = i + 1 + i // 4
        name, tier = next(((r, t) for r, t, low in TIERS if pos <= low), ("Listed", 1))
        out.append(dict(row, ranking={
            "has_prerequisite": False, "is_locked": False, "percentile": pos / 81623 * 100,
            "percentile_range": "0.0% percentile", "position": pos, "rank_name": name, "scope": "global",
            "tier": tier, "tier_name": f"{name} {tier}" if tier else name, "total_players": 81623}))
    return out


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, status, data):
        raw = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        url = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        if url.path == "/__ctl":
            CTL.update({k: int(v) for k, v in q.items() if k in CTL})
            if q.get("best"):
                name, track, score = q["best"].split(":")
                for row in ROWS:
                    if row["nohesi_name"] == name and row["map"] == track:
                        row["score"] = int(score)
            return self.send(200, {**CTL, "hits": HITS["n"]})
        HITS["n"] += 1
        time.sleep(CTL["delay"] / 1000)
        if CTL["fail"]:
            return self.send(500, {"error": "mock failure"})
        if CTL["garbage"]:
            return self.send(200, "<html>not the api</html>")
        if url.path == "/health":
            return self.send(200, {"status": "healthy"})
        rows = ROWS
        if q.get("map"):
            rows = [r for r in rows if r["map"] == q["map"]]
        if url.path == "/scores":
            if q.get("mode"):
                rows = [r for r in rows if r["mode"] == q["mode"]]
            best = {}
            for r in sorted(ROWS, key=lambda r: -r["score"]):
                best.setdefault(r["nohesi_name"], r)
            keep = {id(r) for r in rows}
            best = {n: r for n, r in best.items() if id(r) in keep}
            limit, offset = min(100, int(q.get("limit", 25))), int(q.get("offset", 0))
            full = rank(best.values())
            return self.send(200, {"data": full[offset:offset + limit], "status": "success", "metadata": {
                "limit": limit, "offset": offset, "has_more": offset + limit < len(full),
                "total_filtered_count": len(full), "type": "unified", "mode": "unified"}})
        if url.path.startswith("/scores/"):
            name = unquote(url.path[8:]).lower()
            mine = [r for r in rank(rows) if r["nohesi_name"] == name]
            if not mine:
                return self.send(404, {"error": "Player score not found"})
            r = mine[0]
            return self.send(200, dict(r, percentile=r["ranking"]["percentile"], percentile_range="0.0% percentile",
                                       rank_position=r["ranking"]["position"], total_players=81623,
                                       certified_rank=None, individual_score=None))
        if url.path == "/ranks/thresholds":
            board = rank([r for r in ROWS if r["map"] == q.get("map")])
            t = [{"rank": n, "tier": tier, "lowest_position": low,
                  "min_score": next((r["score"] for r in reversed(board) if r["ranking"]["position"] <= low), 5011)}
                 for n, tier, low in TIERS]
            return self.send(200, {"mode": "map", "map": q.get("map"), "total_players": 68421, "thresholds": t})
        self.send(404, {"error": "not found"})


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
