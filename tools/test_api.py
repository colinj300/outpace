"""API checks against a running site.

    python tools/test_api.py --rig     start everything offline, test it, stop it
    python tools/test_api.py           the site already on 127.0.0.1:8788

Against a site that reads the real leaderboard, only the first group runs: the
rest needs the stand-ins (--board, --steam) and the local database (--db),
which --rig supplies.
"""

import argparse
import concurrent.futures
import hashlib
import hmac
import http.client
import json
import re
import sqlite3
import sys
import time
import urllib.parse

BASE = "http://127.0.0.1:8788"
NAME = "h4"
MAP = "shuto_revival_project_beta"
fails = []
STAMP = str(int(time.time()))[-7:]


class Reply:
    def __init__(self, res):
        self.status = res.status
        self.headers = res.headers
        self.text = res.read().decode("utf-8", "replace")

    @property
    def json(self):
        try:
            return json.loads(self.text)
        except ValueError:
            return {}

    def __repr__(self):
        return f"{self.status} {self.text[:160]}"


def call(method, path, body=None, headers=None, ip="", origin=True):
    """body: a dict is sent as JSON, bytes and text as they are."""
    url = urllib.parse.urlparse(path if path.startswith("http") else BASE + path)
    conn = http.client.HTTPConnection(url.hostname, url.port, timeout=30)
    headers = dict(headers or {})
    if isinstance(body, dict):
        body = json.dumps(body).encode()
        headers.setdefault("content-type", "application/json")
    elif isinstance(body, str):
        body = body.encode()
    if origin:
        headers.setdefault("origin", BASE)
    if ip:
        headers["cf-connecting-ip"] = ip
    conn.request(method, url.path + (f"?{url.query}" if url.query else ""), body, headers)
    try:
        return Reply(conn.getresponse())
    finally:
        conn.close()


def check(label, cond, detail=""):
    print(("  ok   " if cond else "  FAIL ") + label + ("" if cond else f"  [{detail}]"), flush=True)
    if not cond:
        fails.append(label)
    return cond


def claim(name, install, ip="", **extra):
    return call("POST", "/api/claim", {"name": name, "install": install, **extra}, ip=ip, origin=False)


def bearer(token):
    return {"authorization": f"Bearer {token}"}


def make_run(age_s=60, peak=900_000, **over):
    run = {"ts": int((time.time() - age_s) * 1000), "car": "nohesi_bmw_z4", "track": MAP, "peak": peak,
           "dist": 4000, "time": 120, "session": "combo", "tags": ["night"]}
    run.update(over)
    run.setdefault("curve", [{"d": 0, "s": 0}, {"d": 2000, "s": int(run["peak"] * 0.4)},
                             {"d": run["dist"], "s": run["peak"]}])
    return run


def post_runs(token, runs, sign=True, ts=None, key=None, drop=None, tamper=False, ip=""):
    raw = json.dumps({"runs": runs}).encode()
    headers = {**bearer(token), "content-type": "application/json"}
    if sign:
        ts = str(ts or int(time.time() * 1000))
        headers["X-Outpace-Ts"] = ts
        headers["X-Outpace-Sig"] = hmac.new((key or token).encode(), ts.encode() + b"\n" + raw, hashlib.sha256).hexdigest()
        if drop:
            del headers[drop]
    if tamper:
        raw = raw.replace(b"900000", b"990000")
    return call("POST", "/api/runs", raw, headers, ip=ip, origin=False)


# --------------------------------------------------------------- always ----

def basics():
    print("basics")
    res = call("GET", "/")
    check("home renders", res.status == 200 and "Outpace" in res.text, res.status)
    res = call("GET", "/rankings")
    check("rankings render", res.status == 200 and "Shutoko" in res.text, res.status)
    res = call("GET", f"/api/lookup?name={NAME}")
    check("lookup finds a real name", res.status == 200 and res.json.get("found") is True, res)
    check("lookup does not leak the SteamID", "steamid" not in res.text and "7656119" not in res.text, res)
    check("map-scoped lookup", call("GET", f"/api/lookup?name={NAME}&map={MAP}").json.get("found") is True)
    check("lookup 404s unknown", call("GET", "/api/lookup?name=definitely_not_a_driver_9x").status == 404)
    check("unknown profile 404s", call("GET", "/u/nobody_here_9x").status == 404)

    print("linking, the 4.7 way")
    install = f"test-{STAMP}"
    res = claim(NAME, install)
    token = res.json.get("token", "")
    check("claim returns a token", res.status == 200 and token.startswith("op_"), res)
    check("claim says unverified and offers a link",
          res.json.get("verified") is False and res.json.get("verifyUrl", "").startswith(f"{BASE}/verify?c="), res)
    check("claim does not leak the SteamID", "7656119" not in res.text, res)
    check("claim rejects rubbish names", claim("!!!", "x").status == 400)
    check("claim 404s a name that is not on the board", claim("definitely_not_a_driver_9x", "x").status == 404)
    check("claim refuses other sites",
          call("POST", "/api/claim", {"name": NAME, "install": "x"}, {"origin": "https://evil.example"}).status == 403)
    res = call("GET", "/api/me", headers=bearer(token))
    check("me returns the name", res.status == 200 and res.json.get("name") == NAME, res)
    check("a plain me hands out no link", res.json.get("verifyUrl") == "" and res.json.get("verified") is False, res)
    res = call("GET", "/api/me")
    check("me needs a token", res.status == 401 and res.json.get("code") == "bad_token", res)

    again = claim(NAME, install)
    check("claiming again rotates the token", again.json.get("token", token) != token, again)
    res = call("GET", "/api/me", headers=bearer(token))
    check("the old token is dead", res.status == 401 and res.json.get("code") == "bad_token", res)
    token = again.json.get("token", "")

    print("runs")
    runs = [make_run(60 * m, 900_000 + m * 1000, curve=[{"d": 0, "s": 0}, {"d": 2000, "s": 400_000},
                                                        {"d": 4000, "s": 900_000, "t": 119.5}]) for m in range(1, 4)]
    res = post_runs(token, runs, sign=False)
    check("unsigned 4.7 runs are stored", res.status == 200 and len(res.json.get("stored", [])) == 3, res)
    first = (res.json.get("stored") or [{}])[0].get("id", "")
    res = post_runs(token, runs, sign=False)
    check("duplicates are skipped", res.status == 200 and not res.json["stored"] and res.json["skipped"] == 3, res)
    res = post_runs(token, [{"ts": 5, "car": "a", "track": "b", "peak": 0, "dist": 0, "time": 0}, 7, None], sign=False)
    check("junk is rejected with a reason", res.json.get("rejected") == 3 and len(res.json["rejectedRuns"]) == 3, res)
    check("ingest needs a token", call("POST", "/api/runs", {"runs": runs}).status == 401)
    res = call("GET", "/api/runs", headers=bearer(token))
    check("GET /api/runs is not an endpoint", res.status == 404 and res.json.get("code") == "not_found", res)
    res = call("POST", "/api/runs", json.dumps({"runs": [], "x": "\u00e9" * 300_000}, ensure_ascii=False), bearer(token))
    check("size is counted in bytes", res.status == 413, res)
    check("51 runs are too many", post_runs(token, [make_run()] * 51).status == 413)
    check("broken JSON is a 400", call("POST", "/api/runs", "{nope", bearer(token)).status == 400)

    print("signatures")
    res = post_runs(token, [make_run(301)])
    check("a signed run is stored", res.status == 200 and len(res.json.get("stored", [])) == 1, res)
    signed_id = (res.json.get("stored") or [{}])[0].get("id", "")
    for label, options in (("a wrong key", {"key": "op_nope"}), ("a changed body", {"tamper": True}),
                           ("a missing signature", {"drop": "X-Outpace-Sig"}),
                           ("a missing timestamp", {"drop": "X-Outpace-Ts"})):
        res = post_runs(token, [make_run(302)], **options)
        check(f"{label} is refused", res.status == 401 and res.json.get("code") == "bad_signature", res)
    for shift in (-660_000, 660_000):
        res = post_runs(token, [make_run(303)], ts=int(time.time() * 1000) + shift)
        check(f"a clock {shift // 60000} minutes off is refused", res.status == 401 and res.json.get("code") == "clock"
              and abs(res.json.get("now", 0) - time.time() * 1000) < 60_000, res)
    replay, ts = [make_run(304)], int(time.time() * 1000)
    post_runs(token, replay, ts=ts)
    res = post_runs(token, replay, ts=ts)
    check("replaying a signed post stores nothing", res.status == 200 and not res.json["stored"], res)

    print("sanity flags")
    cases = {
        "time": make_run(401, time=700), "speed": make_run(402, dist=40_000, time=60),
        "future": make_run(-3600), "record": make_run(403, peak=4_000_000_000_000),
        "curve_order": make_run(404, curve=[{"d": 0, "s": 0}, {"d": 3000, "s": 800_000}, {"d": 2000, "s": 850_000},
                                            {"d": 4000, "s": 900_000}]),
        "curve_end": make_run(405, curve=[{"d": 0, "s": 0}, {"d": 2000, "s": 100}, {"d": 4000, "s": 200}]),
    }
    flagged = {}
    for flag, run in cases.items():
        res = post_runs(token, [run])
        got = (res.json.get("flagged") or [{"flags": []}])[0]["flags"]
        check(f"flag: {flag}", flag in got and len(res.json.get("stored", [])) == 1, res)
        flagged[flag] = (res.json.get("stored") or [{}])[0].get("id", "")
    res = post_runs(token, [make_run(406, time=600, dist=43_000)])
    check("a full ten minute run is fine", res.json.get("flagged") == [], res)
    feed = call("GET", "/feed").text
    check("feed shows a clean run", first and f"/r/{first}" in feed)
    check("feed leaves flagged runs out", not any(f"/r/{i}" in feed for i in flagged.values() if i))
    check("the driver's own page still lists them", f"/r/{flagged['future']}" in call("GET", f"/u/{NAME}").text)

    print("paces")
    res = call("POST", "/api/pace", {"name": NAME, "map": MAP})
    code = res.json.get("code", "")
    check("pace code created", res.status == 200 and re.fullmatch(r"[A-Z0-9]{6}", code), res)
    check("the same run keeps its code", call("POST", "/api/pace", {"name": NAME, "map": MAP}).json.get("code") == code)
    res = call("GET", f"/api/pace?code={code}")
    check("pace resolves with a curve", res.status == 200 and len(res.json.get("curve", [])) > 1, res)
    check("pace carries the owner", res.json.get("name") == NAME, res)
    check("a flagged run cannot be shared", call("POST", "/api/pace", {"runId": flagged["time"]}).status == 422)
    check("a signed run can be shared", call("POST", "/api/pace", {"runId": signed_id}).status == 200)
    check("unknown code 404s", call("GET", "/api/pace?code=ZZZZZZ").status == 404)
    check("pace page renders", code in call("GET", f"/p/{code}").text)
    check("run page renders", call("GET", f"/r/{first}").status == 200)

    print("headers and files")
    for path in ("/", f"/u/{NAME}", "/demo", "/assets/style.css", "/api/me", "/verify?c=x"):
        head = call("GET", path).headers
        csp = head.get("content-security-policy") or ""
        check(f"security headers on {path}", "script-src 'self';" in csp and "frame-ancestors 'none'" in csp
              and head.get("x-content-type-options") == "nosniff" and head.get("referrer-policy"), dict(head))
    for path in ("/", "/rankings", f"/u/{NAME}", "/feed", "/start", f"/p/{code}", f"/r/{first}", "/demo"):
        text = call("GET", path).text
        check(f"no inline script on {path}", not re.search(r"<script(?![^>]*\ssrc=)|\son[a-z]+=\"", text))
    check("demo pages are not for search engines", call("GET", "/runs").headers.get("x-robots-tag") == "noindex")
    check("live pages are", not call("GET", "/rankings").headers.get("x-robots-tag"))
    check("api answers are not stored", call("GET", "/api/me").headers.get("cache-control") == "no-store")
    sitemap = call("GET", "/sitemap.xml").text
    urls = [u.replace("&amp;", "&") for u in re.findall(r"<loc>https?://[^/]+([^<]*)</loc>", sitemap)]
    check("the sitemap lists live pages only", 4 <= len(urls) < 20 and "run-" not in sitemap, urls)
    check("and they all answer", all(call("GET", u).status == 200 for u in urls))
    zips = re.findall(r'href="(/download/[^"]+)"', call("GET", "/start").text)
    check("the overlay zip on /start exists", zips and all(call("GET", z).status == 200 for z in zips), zips)
    check("HEAD works on a page", call("HEAD", "/rankings").status == 200)
    check("a missing page is a 404", call("GET", "/no-such-page").status == 404)

    print("limits and unlinking")
    with concurrent.futures.ThreadPoolExecutor(20) as pool:
        codes = list(pool.map(lambda _: call("GET", "/api/pace?code=ZZZZZZ", ip="198.51.100.7"), range(150)))
    passed = sum(1 for r in codes if r.status == 404)
    slow = [r for r in codes if r.status == 429]
    check("the limiter is exact under load", passed == 120 and len(slow) == 30, f"{passed} passed")
    check("429 says when to return", slow and int(slow[0].headers.get("retry-after", 0)) > 0)
    res = call("DELETE", "/api/me", headers=bearer(token))
    check("a PC can unlink itself", res.status == 200 and call("GET", "/api/me", headers=bearer(token)).status == 401, res)


# ------------------------------------------------------- Steam sign-in ----

class Browser:
    """Just enough of one: a cookie jar and redirects."""

    def __init__(self, ip="203.0.113.10"):
        self.ip, self.cookie = ip, ""

    def go(self, method, url, form=None, origin=None):
        headers = {"cookie": self.cookie} if self.cookie and url.startswith((BASE, "/")) else {}
        if form is not None:
            headers["content-type"] = "application/x-www-form-urlencoded"
            headers["origin"] = BASE if origin is None else origin
        res = call(method, url, urllib.parse.urlencode(form) if form is not None else None, headers, self.ip, origin=False)
        if res.headers.get("set-cookie"):
            self.cookie = res.headers["set-cookie"].split(";")[0]
        return res

    def press(self, link, **extra):
        return self.go("POST", "/verify", {"c": link.split("c=")[1], **extra})

    def steam(self, link, **extra):
        """Press the button and sign in. Returns the address Steam sends us back to."""
        res = self.press(link, **extra)
        return self.go("GET", res.headers["location"]).headers["location"]

    def sign_in(self, link, **extra):
        return self.go("GET", self.steam(link, **extra))


def rows(db, sql, *args):
    conn = sqlite3.connect(db, timeout=10)
    try:
        found = conn.execute(sql, args).fetchall()
        conn.commit()
        return found
    finally:
        conn.close()


def steam_checks(steam, db):
    mine = call("POST", "/api/claim", {"steamid": "76561190000000001", "install": "auto-pc"}, origin=False)
    check("claim finds a driver by SteamID", mine.status == 200 and mine.json.get("name") == "moostang", mine)
    check("claim never matches a Steam display name",
          call("POST", "/api/claim", {"steam": "moostang steam", "install": "auto-pc2"}, origin=False).status == 400)
    print("Steam sign-in")
    home, away = "203.0.113.10", "198.51.100.20"

    def as_user(number, **extra):
        query = {"steamid": str(76561190000000000 + number), "cancel": 0, "deny": 0, "down": 0, **extra}
        call("GET", f"{steam}/__ctl?{urllib.parse.urlencode(query)}", origin=False)

    name, mine = "moostang", 1  # second in the stand-in's list
    squatter = claim(name, "squatter", away).json
    first = claim(name, "first-pc", home).json
    link = first["verifyUrl"]
    me = call("GET", "/api/me?verify=1", headers=bearer(first["token"]), ip=home).json
    check("me?verify=1 gives a link", "/verify?c=" in me.get("verifyUrl", ""), me)

    user = Browser(home)
    page = user.go("GET", link)
    check("the page names the driver and the PC", page.status == 200 and name in page.text and "T-PC" in page.text, page)
    check("the page warns about links from others", "send you this link" in page.text)
    check("looking at it starts nothing", not user.cookie)
    check("another network is refused", Browser(away).go("GET", link).status == 403)
    check("and cannot press the button", Browser(away).press(link).status == 403)
    other = Browser("2001:db8::1")
    check("an unknown network needs a tick", other.press(link).status == 400 and other.press(link, sure=1).status == 303)
    check("another site cannot press the button",
          user.go("POST", "/verify", {"c": link.split("c=")[1]}, origin="https://evil.example").status == 403)
    check("a guessed code is nothing", user.go("GET", "/verify?c=" + "0" * 32).status == 410)

    res = user.press(link)
    target = urllib.parse.urlparse(res.headers["location"])
    fields = dict(urllib.parse.parse_qsl(target.query))
    check("the button goes to Steam with our address", res.status == 303 and fields["openid.realm"] == BASE
          and fields["openid.return_to"].startswith(f"{BASE}/verify/return?s="), res.headers["location"])
    check("the cookie is http-only", "HttpOnly" in res.headers["set-cookie"] and "SameSite=Lax" in res.headers["set-cookie"])

    def still_open():
        return call("GET", "/api/me", headers=bearer(first["token"])).json.get("verified") is False

    as_user(5)
    res = user.sign_in(link)
    check("the wrong Steam account is refused", res.status == 403 and still_open(), res.status)
    as_user(mine, cancel=1)
    check("cancelling changes nothing", user.sign_in(link).status < 500 and still_open())
    as_user(mine, deny=1)
    check("is_valid:false is refused", user.sign_in(link).status == 403 and still_open())
    as_user(mine, down=1)
    check("Steam being down is a 503", user.sign_in(link).status == 503 and still_open())
    as_user(mine)

    def forged(change):
        back = urllib.parse.urlparse(user.steam(link))
        pairs = change(urllib.parse.parse_qsl(back.query))
        return user.go("GET", f"{BASE}{back.path}?{urllib.parse.urlencode(pairs)}")

    def swap(key, value):
        return lambda pairs: [(k, value if k == key else v) for k, v in pairs]

    attacks = {
        "a foreign provider": swap("openid.op_endpoint", "https://evil.example/openid/login"),
        "a foreign return_to": swap("openid.return_to", "https://evil.example/verify/return"),
        "a claimed_id elsewhere": swap("openid.claimed_id", "https://evil.example/openid/id/76561190000000001"),
        "a different identity": swap("openid.identity", "https://steamcommunity.com/openid/id/76561190000000002"),
        "an unsigned claimed_id": swap("openid.signed", "signed,op_endpoint,identity,return_to,response_nonce,assoc_handle"),
        "an old nonce": swap("openid.response_nonce", "2020-01-01T00:00:00Zabc"),
        "a repeated field": lambda pairs: pairs + [("openid.claimed_id", "x")],
        "a changed signature": swap("openid.sig", "AAAA"),
    }
    for label, change in attacks.items():
        res = forged(change)
        check(f"{label} is refused", res.status == 403 and still_open(), res.status)

    back = user.steam(link)
    check("another browser cannot finish it", Browser(home).go("GET", back).status == 403 and still_open())
    res = user.go("GET", back)
    me = call("GET", "/api/me", headers=bearer(first["token"])).json
    check("the right account verifies the PC", res.status == 200 and me.get("verified") is True, f"{res.status} {me}")
    check("coming back twice does nothing", user.go("GET", back).status in (403, 410))
    check("the link is spent", user.go("GET", link).status == 410)
    res = call("GET", "/api/me", headers=bearer(squatter["token"]))
    check("the squatter's token is revoked", res.status == 401 and res.json.get("code") == "bad_token", res)

    print("a locked name")
    res = claim(name, "squatter", away)
    check("another PC gets a 409 and a link", res.status == 409 and res.json.get("code") == "name_taken"
          and "/verify?c=" in res.json.get("verifyUrl", ""), res)
    lock_link = res.json.get("verifyUrl", "")
    res = claim(name, "squatter", away, check=True)
    check("asking again with check makes no link", res.status == 409 and res.json.get("verifyUrl") == "", res)
    as_user(7)
    check("a stranger's account cannot take it", Browser(away).sign_in(lock_link).status == 403
          and claim(name, "squatter", away).status == 409)
    res = claim(name, "first-pc", home)
    check("the owner's PC claims as before", res.status == 200 and res.json["verified"] and res.json["verifyUrl"] == "", res)
    first = res.json

    as_user(mine)
    second = claim(name, "second-pc", home).json["verifyUrl"]
    check("the owner can add a PC", Browser(home).sign_in(second).status == 200)
    res = claim(name, "second-pc", home, check=True)
    check("whose claim then works", res.status == 200 and res.json.get("verified") is True, res)
    added = res.json
    check("the first PC is still linked", call("GET", "/api/me", headers=bearer(first["token"])).json.get("verified") is True)
    third = claim(name, "third-pc", home).json["verifyUrl"]
    Browser(home).sign_in(third, unlink=1)
    check("and can unlink the others", call("GET", "/api/me", headers=bearer(added["token"])).status == 401)

    token = claim(name, "third-pc", home).json["token"]
    res = post_runs(token, [make_run(500)], ip=home)
    stored = res.json["stored"][0]["id"]
    check("runs from a proved PC say so", rows(db, "SELECT signed, verified FROM runs WHERE id = ?", stored) == [(1, 1)])
    claim("ifigi", "third-pc", home)
    check("moving to another name drops the proof",
          rows(db, "SELECT name, verified FROM installs WHERE id = 'third-pc'") == [("ifigi", 0)])
    check("the name stays locked", claim(name, "fourth-pc", home).status == 409)

    res = claim("passive", "held-other-name", home).json
    hold = claim(name, "held-other-name", home).json["verifyUrl"]
    Browser(home).sign_in(hold)
    check("a token for one name never becomes one for another",
          call("GET", "/api/me", headers=bearer(res["token"])).status == 401)

    late = claim("htx", "late-pc", home).json["verifyUrl"]
    rows(db, "UPDATE verifications SET expires_at = 1 WHERE name = 'htx'")
    check("links expire", Browser(home).go("GET", late).status == 410)
    saved = " ".join(map(str, rows(db, "SELECT * FROM verifications")))
    check("no code, state or address is stored readable",
          late.split("c=")[1] not in saved and "203.0.113" not in saved and "198.51.100" not in saved)


# -------------------------------------------------- leaderboard trouble ----

def board_checks(board, db):
    print("leaderboard trouble")

    def ctl(**settings):
        return call("GET", f"{board}/__ctl?{urllib.parse.urlencode(settings)}", origin=False).json

    def calm():
        ctl(delay=0, fail=0, garbage=0)

    def timed(path):
        start = time.time()
        return call("GET", path), time.time() - start

    def age(ms):
        rows(db, "UPDATE lb_cache SET fetched_at = ?, refreshing = 0", int(time.time() * 1000) - ms)

    calm()
    ctl(delay=800)
    res, took = timed("/u/brit")
    check(f"a cold profile fetches in parallel ({took:.1f} s, 0.8 s each)", res.status == 200 and took < 2.4, took)
    res, took = timed("/rankings?map=nohesi_110&page=4")
    check(f"a cold board too ({took:.1f} s)", res.status == 200 and took < 1.7, took)
    calm()
    time.sleep(0.5)

    before = ctl()["hits"]
    timed("/u/brit")
    check("a fresh copy asks nothing", ctl()["hits"] == before)
    for _ in range(3):
        call("GET", "/api/lookup?name=ghost_driver_404")
    check("a missing driver is asked for once", ctl()["hits"] == before + 1)

    age(300_000)
    ctl(delay=3000)
    res, took = timed("/u/brit")
    check(f"an old copy is served at once ({took:.2f} s)", res.status == 200 and "brit" in res.text and took < 1, took)
    time.sleep(3.5)
    calm()
    newest = rows(db, "SELECT fetched_at FROM lb_cache WHERE key = '/scores/brit'")[0][0]
    check("and refreshed behind the page", newest > time.time() * 1000 - 20_000)

    age(300_000)
    before = ctl(delay=300)["hits"]
    with concurrent.futures.ThreadPoolExecutor(12) as pool:
        list(pool.map(lambda _: call("GET", "/api/lookup?name=brit"), range(12)))
    time.sleep(1)
    check("a crowd causes one refresh", calm() or ctl()["hits"] == before + 1, ctl()["hits"] - before)

    age(2 * 3_600_000)
    ctl(delay=5000)
    res, took = timed("/api/lookup?name=brit")
    check(f"a very old copy waits two seconds at most ({took:.1f} s)", res.status == 200 and took < 3, took)
    time.sleep(4)
    newest = rows(db, "SELECT fetched_at FROM lb_cache WHERE key = '/scores/brit'")[0][0]
    check("while the slow answer still lands", newest > time.time() * 1000 - 20_000)

    for label, setting in (("errors", {"fail": 1}), ("garbage", {"garbage": 1})):
        calm()
        ctl(**setting)
        age(2 * 3_600_000)
        res, _ = timed("/api/lookup?name=brit")
        check(f"{label} upstream: the old copy is served", res.status == 200 and res.json.get("score", 0) > 0, res)
        res = call("GET", "/api/lookup?name=clss")
        check(f"{label} upstream, nothing saved: 503, not 404", res.status == 503 and res.headers.get("retry-after"), res)
        res = claim("clss", "down-pc")
        check(f"{label} upstream: claiming is a 503", res.status == 503 and res.headers.get("retry-after"), res)
        check(f"{label} upstream: pages still render", call("GET", "/rankings?map=nohesi_415&page=3").status in (200, 503))
    res = claim("vex", "old-install-47")
    check("a known PC can link while it is down", res.status == 200, res)
    calm()
    time.sleep(10.5)  # the breaker closes again
    check("it recovers by itself", call("GET", "/api/lookup?name=clss").status == 200)

    print("per-map boards")
    page = "/rankings?map=nohesi_415"
    listed = call("GET", f"{board}/scores?map=nohesi_415&limit=100", origin=False).json["data"]
    check("the board leaves drivers out, as the real one does", "h4" not in [r["nohesi_name"] for r in listed])
    for _ in range(14):
        call("GET", page)
        time.sleep(0.4)
        rows(db, "DELETE FROM limits WHERE key = 'probe:nohesi_415'")
    text = call("GET", page).text
    shown = re.findall(r'class="lbrow__name" href="/u/([^"]+)"', text)
    truth = sorted(
        ((call("GET", f"{board}/scores/{n}?map=nohesi_415", origin=False).json.get("score", 0), n) for n in
         {r["nohesi_name"] for o in (0, 100, 200) for r in
          call("GET", f"{board}/scores?limit=100&offset={o}", origin=False).json["data"]}), reverse=True)
    check("everyone is on the map's board, in order", shown == [n for _, n in truth[:25]], (shown[:5], truth[:5]))
    check("and it says so when it has them all", "Still reading" not in text)
    home = call("GET", "/").text
    check("the front page leads with the same driver", home.index(f'/u/{truth[0][1]}"') > 0)
    text = call("GET", f"/u/{truth[0][1]}").text
    check("the record holder is told so", "Map record" in text)

    print("page cache")
    shared = {"x-test-cache": "1"}
    first = call("GET", "/", headers=shared)
    time.sleep(0.5)
    ctl(delay=0)
    before = ctl()["hits"]
    rows(db, "DELETE FROM lb_cache")
    again = call("GET", "/?utm=junk", headers=shared)
    check("a page is built once for everyone", again.text == first.text and ctl()["hits"] == before, ctl()["hits"] - before)
    check("with its security headers", "script-src 'self'" in again.headers.get("content-security-policy", ""))
    other = call("GET", "/rankings?map=nohesi_110", headers=shared)
    check("another map is another page", "<h1>No Hesi 110" in other.text)
    fresh = call("GET", "/rankings?map=nohesi_415").text
    check("a best from the last day is marked, the rest are not", fresh.count("lbrow--fresh") == 1, fresh.count("lbrow--fresh"))
    check("private pages are never shared", "no-store" in call("GET", "/verify?c=x", headers=shared).headers.get("cache-control", ""))
    res = call("GET", "/assets/fonts/archivo.woff2")
    check("the display face is served from here", res.status == 200)

    print("score history")
    for score in (190_000_000_000, 191_000_000_000):
        ctl(best=f"disko35:{MAP}:{score}")
        age(2 * 3_600_000)
        call("GET", "/u/disko35")
        time.sleep(0.5)
    found = [r[0] for r in rows(db, "SELECT score FROM scores WHERE name = 'disko35' AND map = ? ORDER BY score", MAP)]
    check("each new best is kept", found[-2:] == [190_000_000_000, 191_000_000_000], found)
    check("the profile counts them", call("GET", "/u/disko35").status == 200)
    total = rows(db, "SELECT COUNT(*), COUNT(DISTINCT name || map || mode || score) FROM scores")[0]
    check("no best is kept twice", total[0] == total[1] > 50, total)


def upgrade_checks(db):
    print("a 4.7 database after the upgrade")
    import rig

    res = call("GET", "/api/me", headers=bearer(rig.OLD_TOKEN))
    check("an old token still works", res.status == 200 and res.json.get("name") == "vex" and res.json["runs"] == 1, res)
    check("an old run is public", "/r/oldrun" in call("GET", "/feed").text and call("GET", "/r/oldrun").status == 200)
    check("an old pace resolves", call("GET", "/api/pace?code=BCDFGH").json.get("name") == "vex")
    check("an old run can be shared", call("POST", "/api/pace", {"runId": "oldrun"}).status == 200)
    check("old rows read as unsigned and unflagged",
          rows(db, "SELECT signed, verified, flags, hidden FROM runs WHERE id = 'oldrun'") == [(0, 0, "[]", 0)])
    res = post_runs(rig.OLD_TOKEN, [make_run(77)], sign=False)
    check("an old overlay still publishes", res.status == 200 and len(res.json["stored"]) == 1, res)


def main(argv=None):
    global BASE
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--rig", action="store_true", help="start and stop a throwaway local site")
    parser.add_argument("--base", default=BASE)
    parser.add_argument("--board", default="", help="stand-in leaderboard")
    parser.add_argument("--steam", default="", help="stand-in Steam")
    parser.add_argument("--db", default="", help="the site's local sqlite file")
    args = parser.parse_args(argv)
    fails.clear()
    if args.rig:
        import rig

        with rig.rig() as site:
            BASE = site["base"]
            upgrade_checks(site["db"])
            basics()
            steam_checks(site["steam"], site["db"])
            board_checks(site["board"], site["db"])
            log = open(site["log"], encoding="utf-8").read()
            check("nothing threw", "on our side" not in log and not re.search(r"^.*(GET|POST|DELETE) /\S*: ", log, re.M),
                  re.findall(r"^.*(?:GET|POST|DELETE) /\S*: .*$", log, re.M)[:3])
    else:
        BASE = args.base.rstrip("/")
        if urllib.parse.urlparse(BASE).hostname not in ("127.0.0.1", "localhost"):
            parser.error("these checks write data: local sites only. tools/deploy.py has the read-only live checks")
        basics()
        if args.steam and args.db:
            steam_checks(args.steam.rstrip("/"), args.db)
        if args.board and args.db:
            board_checks(args.board.rstrip("/"), args.db)

    print(f"\n{len(fails)} failure(s)")
    for row in fails:
        print(" -", row)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
