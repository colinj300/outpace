"""Push what the in-game app queued into the local API, as the real bridge would."""

import json
import http.client
import pathlib
import urllib.parse

HOST, PORT = "127.0.0.1", 8788
queue = pathlib.Path(r"C:\Users\THRONE\AppData\Local\Temp\opencode\outpace_run\tracker\publish-queue.jsonl")


cookie = ""


def call(method, path, body=None, headers=None):
    headers = dict(headers or {})
    if cookie:
        headers["cookie"] = cookie
    conn = http.client.HTTPConnection(HOST, PORT, timeout=20)
    conn.request(method, path, body, headers)
    res = conn.getresponse()
    got = res.getheader("set-cookie") or ""
    if "op_sess=" in got:
        globals()["cookie"] = "op_sess=" + got.split("op_sess=")[1].split(";")[0]
    return res.status, res.read().decode()


stamp = str(int(__import__("time").time()) % 100000)
handle = f"q{stamp}"
status, _ = call("POST", "/join", urllib.parse.urlencode(
    {"handle": handle, "name": "Queue Test", "password": "correct-horse-9"}),
    {"content-type": "application/x-www-form-urlencoded", "origin": f"http://{HOST}:{PORT}"})
assert status == 303, status

status, body = call("POST", "/api/pair/start", json.dumps({"device": "lua test"}),
                    {"content-type": "application/json", "origin": f"http://{HOST}:{PORT}"})
code, poll = json.loads(body)["code"], json.loads(body)["poll"]
call("POST", "/api/pair/approve", json.dumps({"code": code}),
     {"content-type": "application/json"})
status, body = call("POST", "/api/pair/claim", json.dumps({"poll": poll}),
                    {"content-type": "application/json"})
token = json.loads(body)["token"]

lines = [line for line in queue.read_text(encoding="utf-8").splitlines() if line.strip()]
print("queued lines:", len(lines))
if not lines:
    raise SystemExit("queue is empty — did the harness run with a token?")

runs = [json.loads(line) for line in lines]
print("sample:", json.dumps(runs[0])[:180])

status, body = call("POST", "/api/runs", json.dumps({"runs": runs}),
                    {"content-type": "application/json", "authorization": f"Bearer {token}"})
print("ingest:", status, body[:200])

status, body = call("GET", f"/u/{handle}")
print("profile has runs:", status, "bmw" in body.lower())
