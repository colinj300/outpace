"""A stand-in for Sign in through Steam, for tests only.

    python tools/fake_steam.py [port]      default 8791

Run the site with -b STEAM_BASE=http://127.0.0.1:8791. The site accepts that
variable only for a loopback address.

GET  /openid/login          signs in at once as the current user and redirects back
POST /openid/login          check_authentication, each assertion valid once
GET  /__ctl?steamid=...     who signs in
     &cancel=1              press Cancel instead
     &deny=1                answer is_valid:false
     &down=1                answer 500
"""

import secrets
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, parse_qsl, urlencode, urlparse

NS = "http://specs.openid.net/auth/2.0"
CTL = {"steamid": "76561190000000000", "cancel": "0", "deny": "0", "down": "0"}
OPEN = {}  # nonce -> the fields we signed


class Steam(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, text="", headers=()):
        raw = text.encode()
        self.send_response(status)
        for key, value in headers:
            self.send_header(key, value)
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        url = urlparse(self.path)
        query = dict(parse_qsl(url.query))
        if url.path == "/__ctl":
            CTL.update({k: v for k, v in query.items() if k in CTL})
            return self.reply(200, str(CTL))
        if url.path != "/openid/login" or query.get("openid.mode") != "checkid_setup":
            return self.reply(404)
        back = query["openid.return_to"]
        if not back.startswith(query["openid.realm"]):
            return self.reply(400, "return_to outside realm")
        join = "&" if "?" in back else "?"
        if CTL["cancel"] == "1":
            return self.reply(302, headers=[("location", back + join + urlencode({"openid.ns": NS, "openid.mode": "cancel"}))])
        who = f"https://steamcommunity.com/openid/id/{CTL['steamid']}"
        nonce = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()) + secrets.token_urlsafe(20)
        fields = {
            "openid.ns": NS, "openid.mode": "id_res",
            "openid.op_endpoint": f"http://{self.headers['host']}/openid/login",
            "openid.claimed_id": who, "openid.identity": who, "openid.return_to": back,
            "openid.response_nonce": nonce, "openid.assoc_handle": "1234567890",
            "openid.signed": "signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
            "openid.sig": secrets.token_urlsafe(20),
        }
        OPEN[nonce] = dict(fields)
        self.reply(302, headers=[("location", back + join + urlencode(fields))])

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("content-length") or 0)).decode()
        if CTL["down"] == "1":
            return self.reply(500)
        form = {k: v[0] for k, v in parse_qs(body).items()}
        known = OPEN.get(form.get("openid.response_nonce"))
        good = (
            known is not None and CTL["deny"] != "1" and form.get("openid.mode") == "check_authentication"
            and all(form.get(k) == v for k, v in known.items() if k != "openid.mode")
        )
        if good:
            del OPEN[form["openid.response_nonce"]]
        self.reply(200, f"ns:{NS}\nis_valid:{'true' if good else 'false'}\n")


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
    ThreadingHTTPServer(("127.0.0.1", port), Steam).serve_forever()
