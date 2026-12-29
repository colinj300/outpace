"""Take what the in-game app queued and push it through the real ingest path.

    python tools/test_queue.py
"""

import http.client
import json
import pathlib
import time

HOST, PORT = "127.0.0.1", 8788
QUEUE = pathlib.Path(r"C:\Users\THRONE\AppData\Local\Temp\opencode\outpace_run\tracker\publish-queue.jsonl")


def call(method, path, body=None, headers=None):
    conn = http.client.HTTPConnection(HOST, PORT, timeout=25)
    headers = dict(headers or {})
    payload = None
    if isinstance(body, dict):
        payload = json.dumps(body)
        headers["content-type"] = "application/json"
    headers["origin"] = f"http://{HOST}:{PORT}"
    conn.request(method, path, payload, headers)
    res = conn.getresponse()
    return res.status, res.read().decode()


def main():
    install = f"queue-{int(time.time())}"
    status, body = call("POST", "/api/claim", {"name": "h4", "install": install})
    assert status == 200, (status, body[:200])
    token = json.loads(body)["token"]

    lines = [line for line in QUEUE.read_text(encoding="utf-8").splitlines() if line.strip()]
    print("queued lines:", len(lines))
    if not lines:
        raise SystemExit("queue is empty — run the harness with a publish.json first")

    runs = [json.loads(line) for line in lines]
    print("sample:", json.dumps(runs[0])[:160])

    status, body = call("POST", "/api/runs", {"runs": runs}, {"authorization": f"Bearer {token}"})
    print("ingest:", status, body[:160])

    status, body = call("GET", "/u/h4")
    print("profile shows runs:", "runs with curves" in body and status == 200)


if __name__ == "__main__":
    main()
