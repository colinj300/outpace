"""API checks against `wrangler pages dev` on 127.0.0.1:8788.

Needs network: claims and profiles are read live from the No Hesi leaderboard.
"""

import http.client
import json
import sys
import time
import urllib.parse
from datetime import datetime, timedelta

HOST, PORT = "127.0.0.1", 8788
NAME = "h4"
fails = []


def call(method, path, body=None, headers=None):
    conn = http.client.HTTPConnection(HOST, PORT, timeout=25)
    headers = dict(headers or {})
    payload = None
    if isinstance(body, dict):
        payload = json.dumps(body)
        headers["content-type"] = "application/json"
    elif isinstance(body, str):
        payload = body
        headers["content-type"] = "application/x-www-form-urlencoded"
    headers["origin"] = f"http://{HOST}:{PORT}"
    conn.request(method, path, payload, headers)
    res = conn.getresponse()
    return res.status, res.read().decode("utf-8", "replace")


def check(label, cond, detail=""):
    print(("  ok   " if cond else "  FAIL ") + label + ("" if cond else f"  [{detail}]"))
    if not cond:
        fails.append(label)


def main():
    stamp = str(int(time.time()))[-6:]

    status, body = call("GET", "/")
    check("home renders", status == 200 and "Race your best" in body, status)

    status, body = call("GET", "/rankings")
    check("rankings render", status == 200 and "Shutoko" in body, status)

    status, body = call("GET", f"/api/lookup?name={NAME}")
    check("lookup finds a real name", status == 200 and json.loads(body).get("found") is True, status)

    status, body = call("GET", "/api/lookup?name=definitely_not_a_driver_9x")
    check("lookup 404s unknown", status == 404, status)

    status, body = call("POST", "/api/claim", {"name": NAME, "install": f"test-{stamp}"})
    check("claim returns a token", status == 200 and json.loads(body).get("token", "").startswith("op_"), body[:120])
    token = json.loads(body).get("token", "")
    auth = {"authorization": f"Bearer {token}"}

    status, body = call("POST", "/api/claim", {"name": "!!!", "install": "x"})
    check("claim rejects rubbish names", status == 400, status)

    status, body = call("GET", "/api/me", headers=auth)
    check("me returns the name", status == 200 and json.loads(body)["name"] == NAME, status)

    status, body = call("GET", "/api/me")
    check("me needs a token", status == 401, status)

    now = datetime.now()
    runs = [
        {
            "ts": int((now - timedelta(minutes=m)).timestamp() * 1000),
            "car": "nohesi_bmw_z4",
            "track": "shuto_revival_project_beta",
            "peak": 900_000 + m * 1000,
            "dist": 4000 + m,
            "time": 120,
            "session": "combo",
            "curve": [{"d": 0, "s": 0}, {"d": 2000, "s": 400_000}, {"d": 4000, "s": 900_000}],
            "tags": ["night"],
        }
        for m in range(1, 4)
    ]
    status, body = call("POST", "/api/runs", {"runs": runs}, auth)
    check("ingest stores runs", status == 200 and len(json.loads(body).get("stored", [])) == 3, body[:160])

    status, body = call("POST", "/api/runs", {"runs": runs}, auth)
    check("duplicates skipped", status == 200 and not json.loads(body)["stored"], body[:100])

    status, body = call("POST", "/api/runs", {"runs": [{"ts": 5, "car": "a", "track": "b",
                                                        "peak": 0, "dist": 0, "time": 0}]}, auth)
    check("junk rejected", status == 200 and json.loads(body)["rejected"] == 1, body[:100])

    status, body = call("POST", "/api/runs", {"runs": runs})
    check("ingest needs auth", status == 401, status)

    status, body = call("POST", "/api/pace", {"name": NAME, "map": "shuto_revival_project_beta"})
    check("pace code created", status == 200 and len(json.loads(body).get("code", "")) == 6, body[:140])
    code = json.loads(body).get("code", "")

    status, body = call("GET", f"/api/pace?code={code}")
    pace = json.loads(body) if status == 200 else {}
    check("pace resolves with a curve", status == 200 and len(pace.get("curve", [])) > 1, body[:140])
    check("pace carries the owner", pace.get("name") == NAME, pace.get("name"))

    status, body = call("GET", "/api/pace?code=ZZZZZZ")
    check("unknown code 404s", status == 404, status)

    status, body = call("GET", f"/u/{NAME}")
    check("profile renders", status == 200 and "#" in body, status)

    status, body = call("GET", f"/p/{code}")
    check("pace page renders", status == 200 and code in body, status)

    status, body = call("GET", "/feed")
    check("feed renders", status == 200 and NAME in body, status)

    status, body = call("GET", "/u/nobody_here_9x")
    check("unknown profile 404s", status == 404, status)

    status, body = call("GET", "/api/lookup?name=" + NAME + "&map=shuto_revival_project_beta")
    check("map-scoped lookup", status == 200 and json.loads(body).get("found") is True, status)

    print()
    print(f"{len(fails)} failure(s)")
    for row in fails:
        print(" -", row)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
