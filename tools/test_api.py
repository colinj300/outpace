"""End-to-end check of the API against `wrangler pages dev` on 127.0.0.1:8788.

    python tools/test_api.py
"""

import http.client
import json
import re
import sys
import time
import urllib.parse
from datetime import datetime, timedelta

HOST, PORT = "127.0.0.1", 8788
fails = []


def call(method, path, *, body=None, json_body=None, cookie=None, token=None, form=None):
    conn = http.client.HTTPConnection(HOST, PORT, timeout=20)
    headers = {}
    payload = None
    if json_body is not None:
        payload = json.dumps(json_body)
        headers["content-type"] = "application/json"
    elif form is not None:
        payload = urllib.parse.urlencode(form)
        headers["content-type"] = "application/x-www-form-urlencoded"
    elif body is not None:
        payload = body
    if cookie:
        headers["cookie"] = cookie
    if token:
        headers["authorization"] = f"Bearer {token}"
    headers["origin"] = f"http://{HOST}:{PORT}"
    conn.request(method, path, payload, headers)
    res = conn.getresponse()
    data = res.read().decode("utf-8", "replace")
    conn.close()
    return res.status, data, {k.lower(): v for k, v in res.getheaders()}


def check(label, cond, detail=""):
    if cond:
        print(f"  ok   {label}")
    else:
        print(f"  FAIL {label} {detail}")
        fails.append(label)


def main():
    handle = f"t{int(time.time()) % 100000}"

    status, body, _ = call("GET", "/")
    check("landing renders", status == 200 and "Your best, on the record" in body, status)

    status, body, headers = call("POST", "/join", form={
        "handle": handle, "name": "Test Driver", "password": "correct-horse-9"})
    check("signup redirects", status == 303, status)
    cookie_value = re.search(r"op_sess=([^;]+)", headers.get("set-cookie", ""))
    check("session cookie set", bool(cookie_value))
    cookie = f"op_sess={cookie_value.group(1)}" if cookie_value else ""
    assert cookie

    status, body, _ = call("GET", "/", cookie=cookie)
    check("dashboard when signed in", status == 200 and "Signed in as @" in body, status)

    status, body, _ = call("POST", "/join", form={
        "handle": handle, "name": "Dup", "password": "correct-horse-9"})
    check("duplicate handle rejected", status == 400 and "taken" in body, status)

    status, body, _ = call("POST", "/login", form={"handle": handle, "password": "wrong-password"})
    check("bad password rejected", status == 401, status)

    status, body, _ = call("POST", "/login", form={"handle": handle, "password": "correct-horse-9"})
    check("login works", status == 303, status)

    # pairing
    status, body, _ = call("POST", "/api/pair/start", json_body={"device": "test rig"})
    check("pair start", status == 200, status)
    pair = json.loads(body)
    code, poll = pair["code"], pair["poll"]
    check("code shape", re.fullmatch(r"[BCDFGHJKLMNPQRSTVWXYZ23456789]{6}", code) is not None, code)

    status, body, _ = call("POST", "/api/pair/claim", json_body={"poll": poll})
    check("claim pending before approval", status == 202, status)

    status, body, _ = call("POST", "/api/pair/approve", json_body={"code": code}, cookie=cookie)
    check("approve by session", status == 200, status)

    status, body, _ = call("POST", "/api/pair/claim", json_body={"poll": poll})
    check("claim returns token", status == 200, status)
    token = json.loads(body)["token"]
    check("token shape", token.startswith("op_"), token[:6])

    status, body, _ = call("POST", "/api/pair/claim", json_body={"poll": poll})
    check("second claim is 410", status == 410, status)

    status, body, _ = call("POST", "/api/pair/approve", json_body={"code": code}, cookie=cookie)
    check("re-approve used code is 409", status == 409, status)

    status, body, _ = call("GET", "/api/me", token=token)
    check("me returns handle", status == 200 and json.loads(body)["handle"] == handle, status)

    status, body, _ = call("GET", "/api/me", token="op_deadbeef")
    check("bad token rejected", status == 401, status)

    # publishing
    now = datetime.now()
    runs = []
    for i in range(3):
        t = now - timedelta(minutes=30 - i * 5)
        runs.append({
            "ts": int(t.timestamp() * 1000),
            "car": "bmw_z4",
            "track": "srp_shutoko",
            "peak": 400_000 + i * 90_000,
            "dist": 3000 + i * 400,
            "time": 90 + i * 10,
            "session": "combo" if i == 2 else "clean",
            "curve": [{"d": 0, "s": 0}, {"d": 1500, "s": 200000 + i * 1000}, {"d": 3000 + i * 400, "s": 400000 + i * 90000}],
            "tags": ["night"],
            "note": "api test",
        })
    status, body, _ = call("POST", "/api/runs", json_body={"runs": runs}, token=token)
    check("batch ingest", status == 200 and len(json.loads(body)["stored"]) == 3, body[:120])

    status, body, _ = call("POST", "/api/runs", json_body={"runs": runs}, token=token)
    check("duplicates skipped", status == 200 and not json.loads(body)["stored"], body[:80])

    status, body, _ = call("POST", "/api/runs", json_body={"runs": [{"ts": 1, "car": "x", "track": "y",
                                                                     "peak": -5, "dist": 0, "time": 0}]}, token=token)
    check("rubbish rejected", status == 200 and json.loads(body)["rejected"], body[:80])

    status, body, _ = call("POST", "/api/runs", json_body={"runs": runs})
    check("ingest needs a token", status == 401, status)

    # pages
    status, body, _ = call("GET", f"/u/{handle}")
    check("profile renders runs", status == 200 and "api test" not in body and "bmw" in body.lower(), status)

    status, body, _ = call("GET", "/api/devices", cookie=cookie)
    device_id = json.loads(body)["devices"][0]["id"] if status == 200 else ""
    check("device listed", status == 200 and bool(device_id), status)

    status, body, _ = call("GET", "/u/" + handle)
    match = re.search(r'href="/r/([a-z0-9]+)"', body)
    check("run link present", bool(match))
    if match:
        status, run_body, _ = call("GET", f"/r/{match.group(1)}")
        check("run page renders", status == 200 and "curve" in run_body, status)

    status, body, _ = call("GET", "/feed")
    check("feed includes the run", status == 200 and handle in body, status)

    # visibility
    status, body, _ = call("POST", "/settings", form={
        "name": "Test Driver", "callsign": "T", "bio": "b", "accent": "200", "public": "0"}, cookie=cookie)
    check("settings save", status == 200, status)
    status, body, _ = call("GET", f"/u/{handle}")
    check("unlisted hidden from strangers", status == 403, status)
    status, body, _ = call("GET", f"/u/{handle}", cookie=cookie)
    check("unlisted visible to owner", status == 200, status)

    # device revoke kills the token
    status, body, _ = call("DELETE", f"/api/devices?id={device_id}", cookie=cookie)
    check("device removed", status == 200, status)
    status, body, _ = call("GET", "/api/me", token=token)
    check("revoked token stops working", status == 401, status)

    print()
    print(f"{len(fails)} failure(s)")
    for f in fails:
        print(" -", f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
