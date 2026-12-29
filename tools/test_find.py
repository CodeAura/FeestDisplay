"""Tests for finding the Hub (desktop/sp_find.py, the app's Remote and the Hub's own answering).

    python3 tools/test_find.py
"""
import http.server
import json
import pathlib
import socket
import sys
import tempfile
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "desktop"), str(ROOT / "hub")]
import sp_find as F  # noqa: E402
import feestdisplay_hub as H  # noqa: E402


def fake(name, body=None):
    class P(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.send_response(200)
            self.end_headers()
            self.wfile.write(json.dumps(body or {"hub": name, "port": 1}).encode())

        def log_message(self, *a):
            pass
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), P)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f"127.0.0.1:{s.server_port}"


a, A = fake("Server")
b, B = fake("Ander")
x, X = fake("", {"iets": "anders"})
assert F.ping(A) == "Server" and F.ping(X) == "" and F.ping("127.0.0.1:1") == ""
assert F.pick({B: "Ander", A: "Server"}, "Server") == (A, "Server")          # the same name first
assert F.pick({B: "Ander"}, "Server", others=False) is None                  # never just any Hub
assert F.pick({B: "Ander"}, "Server") == (B, "Ander") and F.pick({}, "") is None
F.broadcast = lambda *k, **kw: {B: "Ander"}
F_scan, F.scan = F.scan, lambda *k, **kw: {A: "Server"}
assert F.find(A, "Server") == (A, "Server")                                  # last time's address, not the first that calls
assert F.find("127.0.0.1:1", "Server", others=False) == (A, "Server")        # broadcast finds another one: the scan goes on
assert F.find("", "Weg", others=False) is None
assert F_scan(["127.0.0"], a.server_port).get(A) == "Server"
print("ok  kiezen")

import importlib  # noqa: E402
importlib.reload(F)
# The Hub: port 8771 was still taken at the start, comes free, and the Hub answers after all. An error doesn't end it.
block = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
block.bind(("0.0.0.0", 0))
H.DISCOVERY_PORT = block.getsockname()[1]
real, H.time.sleep = time.sleep, lambda s: real(min(s, .05))
with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    hub.port, hub.found_on, hub.udp = 8770, True, None
    if sys.platform != "win32":
        assert not hub._udp_open()
    threading.Thread(target=hub._discovery, daemon=True).start()
    ask = lambda: F.broadcast(.6, H.DISCOVERY_PORT, ["127.0.0.1"])  # noqa: E731
    block.close()
    real(.3)
    assert list(ask()) == ["127.0.0.1:8770"], "antwoordt niet nadat de poort vrijkwam"

    class Bad:   # one network error, then the real socket again
        def __init__(self, s): self.s, self.n = s, 0
        def recvfrom(self, n):
            self.n += 1
            if self.n == 1:
                raise OSError("reset")
            return self.s.recvfrom(n)
        def sendto(self, *k): return self.s.sendto(*k)
        def close(self): self.s.close()
    hub.udp = Bad(hub.udp)
    ask()
    assert ask(), "stopte na een netwerkfout"
    hub.found_on = False
print("ok  antwoorden")

import feestdisplay_app as App  # noqa: E402
with tempfile.TemporaryDirectory() as d:
    App.data_dir = lambda: pathlib.Path(d)
    App.time.sleep = lambda s: real(.02)
    moves = {"hubs": {}}
    F.broadcast = lambda *k, **kw: moves["hubs"]
    F.scan = lambda *k, **kw: {}
    r = App.Remote(A, "Server")
    threading.Thread(target=r.watch, daemon=True).start()
    real(.2)
    a.shutdown(); a.server_close()          # the server gets another address ...
    moves["hubs"] = {B: "Ander"}            # ... and first only another Hub answers
    real(.5)
    assert r.addr == A, "sprong naar een andere Hub"
    c, C = fake("Server")
    moves["hubs"] = {B: "Ander", C: "Server"}
    real(.5)
    assert (r.addr, r.name) == (C, "Server") and App.load_role()["hub"] == C
    assert not App.own_pin()
    (pathlib.Path(d) / "hub.json").write_text('{"pin": "x"}')
    assert App.own_pin()
print("ok  verhuizen")

# On a Mac the screen's window asks the app, which passes only a screen's own questions on to the Hub.
import http.server  # noqa: E402
import urllib.error  # noqa: E402
asked = []
class Far(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        asked.append((self.path, self.headers["Host"]))
        self.send_response(404 if "weg" in self.path else 200); self.send_header("Content-Type", "application/x"); self.end_headers(); self.wfile.write(b"hoi")
    def log_message(self, *a): pass
far = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Far)
app = http.server.ThreadingHTTPServer(("127.0.0.1", 0), App.functools.partial(App.Handler, directory=str(App.web_root())))
for s in (far, app):
    threading.Thread(target=s.serve_forever, daemon=True).start()
def get(path):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{app.server_port}{path}", timeout=8) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
at = f"127.0.0.1:{far.server_port}"
App.REMOTE, App.VIA_APP = App.Remote(at, "Server"), True
assert json.loads(get("/hub-address")[1]) == {"hub": f"127.0.0.1:{App.PORT}", "at": at}
assert get("/api/screen?id=a&name=b%20c") == (200, b"hoi") and asked[-1] == ("/api/screen?id=a&name=b%20c", at)
assert get("/foto/0123456789abcdef.jpg") == (200, b"hoi") and get("/api/cover?n=weg")[0] == 404
n = len(asked)
assert get("/api/admin/state")[0] == 404 and get("/foto/../hub.json")[0] == 404 and get("/index.html")[0] == 200 and len(asked) == n   # nothing else
far.shutdown(); far.server_close()
assert get("/api/race")[0] == 502                  # the Hub is off: the screen says so
App.VIA_APP = False
assert json.loads(get("/hub-address")[1])["hub"] == at and get("/api/screen")[0] == 404   # Windows and Linux: straight to the Hub
App.REMOTE = None
assert json.loads(get("/hub-address")[1]) == {"hub": "", "at": ""}
app.shutdown(); app.server_close()
print("ok  via de app")

# No other Hub on the network: the whole of it is knocked on less and less; one found: every five minutes again.
scans, found = [], {}
F.scan, F.broadcast = lambda: scans.append(1) or dict(found), lambda: {}
o = F.Others(8770)
assert o(False) == "" and o(False) == "" and len(scans) == 1 and o.every == 600
o.scanned -= 601
assert o(False) == "" and len(scans) == 2 and o.every == 1200
found["10.9.9.9:8770"], o.scanned = "Server", o.scanned - 1201
assert o(False) == "10.9.9.9:8770" and o.every == 300 and o(True) == "10.9.9.9:8770"
print("ok: rustig zoeken naar een andere Hub")
