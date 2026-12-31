"""Tests for the bar and the kitchen (hub/sp_bar.py): the menu, ordering, how busy it is, asking for help, and the page's PIN.

    python3 tools/test_bar.py
"""
import json
import os
import pathlib
import sys
import tempfile
import threading
import functools
import time
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402
import sp_hosts  # noqa: E402

A, B, C = "g-anna-000001", "g-boris-00001", "g-tim-0000001"
with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    p, cfg = hub.party, hub.cfg
    host = lambda **b: hub.admin("bar", b)  # noqa: E731
    go = lambda v, a, **b: hub.guest_action(a, {"voter": v, **b})[1]  # noqa: E731
    bar = lambda a, **b: hub.bar_action(a, b)  # noqa: E731
    mine = lambda v: hub.guest_state(v)["bar"]["mine"]  # noqa: E731

    # The menu.
    assert hub.guest_state(A)["bar"] is None and not go(A, "order", items=[["x", 1]])["ok"]
    assert host(on=True)[0] == 200 and hub.guest_state(A)["bar"] is None, "an empty menu: nothing to order"
    assert host(example=True)[0] == 200 and host(example=True)[0] == 400 and host(add=" bier ", kind="drank")[0] == 400
    assert host(add="", kind="drank")[0] == 400 and host(add="Taart", kind="iets")[0] == 400
    assert host(add="<b>Taart</b>", kind="eten", alc=True)[0] == 200
    menu = {m["name"]: m for m in cfg["bar_menu"]}
    assert "bTaart/b" in menu and not menu["bTaart/b"]["alc"] and menu["Bier"]["alc"]
    assert host(**{"del": menu["bTaart/b"]["id"]})[0] == 200 and len(cfg["bar_menu"]) == 6
    I = {m["name"]: m["id"] for m in cfg["bar_menu"]}
    print("ok  de kaart", flush=True)

    # Ordering: drinks and food apart, and what can't.
    for v, n in ((A, "Anna"), (B, "Boris"), (C, "Tim")):
        go(v, "hello", name=n)
    assert go(A, "order", name="Anna", items=[[I["Bier"], 2], [I["Bitterballen"], 1]], note=" zonder\nijs <i>")["ok"]
    assert [(o["station"], o["state"], o["note"]) for o in cfg["bar_orders"]] == [("bar", "new", "zonder ijs i"), ("keuken", "new", "zonder ijs i")]
    for bad in (None, [], "x", [["x"]], [[I["Bier"], 0]], [[I["Bier"], -1]], [[I["Bier"], True]], [[I["Bier"], 1.5]], [["weg", 1]], [[I["Bier"], 99]], [[I["Bier"], 5], [I["Bier"], 5]]):
        assert go(B, "order", name="Boris", items=bad)["ok"] is False, bad
    for _ in range(2):
        assert go(A, "order", name="Anna", items=[[I["Cola"], 1]])["ok"]
    assert not go(A, "order", name="Anna", items=[[I["Cola"], 1]])["ok"], "three open at the bar"
    assert go(A, "order", name="Anna", items=[[I["Chips"], 1]])["ok"], "the kitchen counts apart"
    assert not go(B, "order-cancel", id=mine(A)[0]["id"])["ok"], "not somebody else's"
    assert go(A, "order-cancel", id=next(o["id"] for o in mine(A) if o["items"][0]["name"] == "Chips"))["ok"]
    assert A not in json.dumps(hub.bar_state()) and A not in json.dumps(hub.admin_state(), default=str)
    print("ok  bestellen", flush=True)

    # The bar works through them; the guest and the screens hear about it.
    first = mine(A)[0]["id"]
    assert bar("order", id=first, state="done")[0] == 409 and bar("order", id="weg", state="busy")[0] == 409 and bar("order", id=first, state="x")[0] == 409
    assert bar("order", id=first, state="busy")[0] == 200 and not go(A, "order-cancel", id=first)["ok"]
    assert bar("order", id=first, state="ready")[0] == 200 and mine(A)[0]["state"] == "ready"
    now = hub.now_ms()
    assert p.screen(now)["bar"]["names"] == ["Anna"] and p.screen(now)["bar"]["station"] == "bar"
    assert go(B, "order", name="Boris", items=[[I["Water"], 1]])["ok"]
    his = mine(B)[0]["id"]
    bar("order", id=his, state="ready")
    assert p.screen(now)["bar"]["names"] == ["Anna", "Boris"], "together"
    assert bar("order", id=first, state="done")[0] == 200 and first not in [o["id"] for o in mine(A)]
    assert bar("order", id=his, state="busy")[0] == 200 and mine(B)[0]["state"] == "busy", "not ready after all"
    p.bar_told = None
    assert hub.admin("guest", {"key": sp_hosts.key(B), "mute": True})[0] == 200
    bar("order", id=his, state="ready")
    assert "bar" not in (p.screen(now) or {}) and mine(B)[0]["state"] == "ready", "a muted guest can order, but isn't on the screens"
    hub.admin("guest", {"key": sp_hosts.key(B), "mute": False})
    bar("order", id=his, state="busy")
    host(screen=False)
    bar("order", id=his, state="ready")
    assert "bar" not in (p.screen(now) or {})
    host(screen=True)
    print("ok  klaar", flush=True)

    # Run out: gone from the menu at once, and why an order can't be made.
    assert bar("out", id=I["Cola"], **{"is": True})[0] == 200 and "op" in go(B, "order", name="Boris", items=[[I["Cola"], 1]])["msg"]
    cola = next(o["id"] for o in mine(A) if o["items"][0]["name"] == "Cola")
    assert bar("order", id=cola, state="no")[0] == 200 and next(o for o in mine(A) if o["id"] == cola)["why"] == "Cola is op."
    assert cola not in [o["id"] for o in hub.bar_state()["orders"]] and bar("order", id=cola, state="busy")[0] == 409
    assert bar("out", id=I["Cola"], **{"is": False})[0] == 200 and bar("out", id="weg", **{"is": True})[0] == 409
    print("ok  op is op", flush=True)

    # How busy: first only how many, after three orders in minutes too.
    p.bar_reset()
    p.bar_took, p.bar_last = {"bar": [], "keuken": []}, {"bar": 0.0, "keuken": 0.0}
    assert p.bar_busy() == [{"station": "bar", "open": 0, "mins": None, "level": 0}, {"station": "keuken", "open": 0, "mins": None, "level": 0}]
    p.bar_took["bar"] = [120, 120, 180]
    for v in (A, B, C):
        go(v, "order", name="Naam", items=[[I["Water"], 1]])
        cfg["bar_orders"][-1]["at"] = time.time() + len(cfg["bar_orders"]) / 100
    s = [mine(v)[0] for v in (A, B, C)]
    assert [(o["ahead"], o["mins"]) for o in s] == [(0, 2), (1, 4), (2, 6)] and p.bar_busy()[0] == {"station": "bar", "open": 3, "mins": 8, "level": 1}
    cfg["bar_orders"][0]["at"] = time.time() - 60
    bar("order", id=s[0]["id"], state="ready")
    assert 59 <= p.bar_took["bar"][-1] <= 61 and mine(B)[0]["ahead"] == 0
    cfg["bar_orders"][0]["since"] = time.time() - 3 * 3600
    assert not mine(A), "nobody came for it"
    # Kept when the Hub restarts, but not in a back-up.
    hub._save()
    again = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    assert len(again.cfg["bar_orders"]) == 2 and again.cfg["bar_menu"] == cfg["bar_menu"]
    import io, zipfile  # noqa: E401
    cfg["bar_pin"] = "4321"
    kept = zipfile.ZipFile(io.BytesIO(hub.backup_zip())).read("hub.json").decode()
    assert '"4321"' not in kept and "bar_orders" not in kept and "bar_menu" in kept
    cfg["bar_pin"] = ""
    print("ok  drukte", flush=True)

    # Somebody has to come: a helper's phone, the helpers' page and the host.
    cfg.update(host="Mike", cohosts_on=True, cohosts=[{"name": "Tim", "voter": C}])
    assert bar("call", text="IJs halen", station="keuken")[0] == 200 and bar("call", text="ijs halen")[0] == 409 and bar("call", text=" ")[0] == 409
    c = p.bar_wanted()[0]
    assert c["who"] == "keuken" and hub.guest_state(C)["dj_calls"][0]["text"] == "IJs halen" and hub.guest_state(A)["dj_calls"] == []
    assert hub.help_state()["calls"][0]["id"] == c["id"] and hub.waiting()["items"][0]["kind"] == "bar-call" and p.admin()["bar"]["calls"]
    assert go(A, "coming", id=c["id"])["ok"] is False and go(C, "coming", id=c["id"])["ok"] and not p.bar_wanted()
    assert hub.bar_state()["calls"][0]["by"] == [p.names[C]] and hub.help_action("coming", {"id": c["id"]})[0] == 409
    assert bar("call-done", id=c["id"])[0] == 200 and not hub.bar_state()["calls"]
    bar("call", text="Glazen")
    assert hub.admin("bar-call", {"id": p.bar_wanted()[0]["id"], "ok": False})[0] == 200 and hub.bar_state()["calls"][0]["no"]
    bar("call", text="Nog iets")
    assert hub.help_action("coming", {"id": p.bar_wanted()[0]["id"]})[0] == 200 and hub.bar_state()["calls"][1]["by"] == ["Je hulp"]
    assert bar("notice", text="x")[0] == 404
    print("ok  hulp roepen", flush=True)

    # The badges: kept names, and the way to the page.
    go(A, "hello", name="Anna")
    assert hub.admin("cohosts", {"person": "Anna", "roles": ["bar"], "more": True})[0] == 200 and hub.admin("cohosts", {"person": "Kok", "roles": ["keuken"]})[0] == 200
    assert hub.admin("claim", {"id": sp_hosts.key(A), "ok": True})[0] == 200 if hub.guest_state(A)["claim"] else hub.admin("guest", {"key": sp_hosts.key(A), "roles": ["bar"]})[0] == 200
    assert sp_hosts.stars(cfg)[A] == 16 and hub.guest_state(A)["co"] == 16 and "help" not in hub.guest_state(A)
    go(B, "hello", name="Kok")
    assert p.names[B] == "Gast" and hub.guest_state(B)["claim"]["name"] == "Kok"

    # The PIN, over the network.
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H.HubHandler, hub))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    def ask(path, pin="", body=None):
        r = urllib.request.Request(f"http://127.0.0.1:{httpd.server_port}{path}", json.dumps(body).encode() if body is not None else None, {"X-FeestDisplay-Bar": pin, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(r, timeout=5) as f:
                return f.status, f.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, ""
    assert ask("/api/bar")[0] == 403, "without a PIN the page is off"
    cfg["pin"], cfg["help_pin"] = "1111", "2222"
    for bad in ("1111", "2222", "12"):
        assert hub.admin("bar-pin", {"pin": bad})[0] == 400, bad
    assert hub.admin("bar-pin", {"pin": "5823"})[0] == 200 and hub.admin("help-pin", {"pin": "5823"})[0] == 400 and hub.admin("pin", {"pin": "5823"})[0] == 400
    assert "help" in hub.guest_state(A)
    code, page = ask("/bar")
    assert code == 200 and "/*dashboard*/" not in page and "const Kaart" in page and "Bestellingen bij de bar" in page
    assert ask("/api/bar", "9999")[0] == 401 and ask("/api/bar", "5823")[0] == 200 and ask("/api/bar/out", "", {"id": "x"})[0] == 401
    assert ask("/api/bar/out", "5823", {"id": I["Bier"], "is": True})[0] == 200 and ask("/api/bar/order", "5823", [])[0] == 400
    for _ in range(5):
        ask("/api/bar", "0000")
    assert ask("/api/bar", "5823")[0] == 401, "five wrong ones: locked for a while"
    host(on=False)
    assert ask("/api/bar", "5823")[0] == 403 and hub.guest_state(A)["bar"] is None
    assert sp_hosts.stars(cfg)[A] == 0 and hub.guest_state(A)["co"] == 0, "switched off, its badges are gone too"
    hub.admin("party", {"reset": True})
    p.new_party()
    assert not cfg["bar_orders"] and not p.bar_calls and cfg["bar_menu"], "a new party starts without orders, with the same menu"
    print("ok  badges en pincode", flush=True)
os._exit(0)
