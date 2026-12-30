"""Tests for the guest list (hub/sp_guests.py) and the names (hub/sp_names.py): muting a guest, another name, which names
are refused, and the helpers' page.

    python3 tools/test_guests.py
"""
import functools
import threading
import urllib.error
import urllib.request
import json
import time
import os
import pathlib
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402
import sp_hosts  # noqa: E402
import sp_names  # noqa: E402

GOOD = """Sanne,Tim,Bo,Ng,Bryn,Goldschmidt,Hirschfeld,Schwartz,Coco,Xiadani,Kutlu,Pike,Dick,Hoernig,Liberty,Kees-Jan,D'Angelo,Jan van Dijk,Mike 2,
Sanne 🎉,José,Søren,Łukasz,Αλέξης,Мила,李明,Krzysztof,Aaron,DJ Sanne,Sjors,Wrzesniewski,Nguyen,Opa Piet,Lynn,Rhys,Schijndel,Cassandra"""
BAD = """asdfgh,!!!!,a,1234567,qwerty,hjkl,aaaa,lalalala,hahaha,Test,gast,Host,Kanker,k u t,K4nker,fuck you,f u c k,xxx,jsjsks,dfkjgh,blabla,p3nis,..--..,😀😀,12ab345"""
for n in GOOD.replace("\n", "").split(","):
    assert not sp_names.problem(n), (n, sp_names.problem(n))
for n in BAD.split(","):
    assert sp_names.problem(n), n
assert [sp_names.tidy(n) for n in ("jan van dijk", "ANNE", "JP", "kees-jan", "McDonald", " x\n y ")] == ["Jan van Dijk", "Anne", "JP", "Kees-Jan", "McDonald", "x y"]
print("ok  echte namen en onzin", flush=True)

A, B, C = "g-anna-000001", "g-boris-00001", "g-tim-0000001"
SONG = {"uri": "spotify:track:abcdefghij0123456789", "title": "Zomeravond", "artist": "De Voorbeelden", "art": ""}
with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    p, cfg = hub.party, hub.cfg
    cfg.update(msg_on=True, req_on=True, emo_on=True, vote_on=True, cohosts_on=True, cohosts=[{"name": "Tim"}], host="Mike")
    go = lambda v, a, **b: hub.guest_action(a, {"voter": v, **b})[1]  # noqa: E731
    host = lambda **b: hub.admin("guest", b)  # noqa: E731
    row = lambda v: next(g for g in p.guest_list() if g["key"] == sp_hosts.key(v))  # noqa: E731
    again = lambda: (p.msg_last.clear(), p.req_last.clear())  # noqa: E731
    hub.found_uris = {SONG["uri"]: SONG}
    queued = []
    hub.spotify.queue = queued.append

    for v, n in ((A, "Anna"), (B, "Boris"), (C, "Tim")):
        go(v, "hello", name=n)
        hub.guest_state(v)
    # Tim is a helper's name: this phone is Gast until the host says yes in the dashboard.
    assert p.names[C] == "Gast" and row(C)["star"] == 0 and hub.guest_state(C)["claim"]["name"] == "Tim"
    assert go(C, "message", name="tim", text="Ik ben Tim")["ok"] and p.msgs.pop()["name"] == "Gast" and p.sent.clear() is None
    assert hub.admin("claim", {"id": sp_hosts.key(C), "ok": True})[0] == 200 and p.names[C] == "Tim" and hub.guest_state(C)["claim"] is None
    assert hub.admin("claim", {"id": sp_hosts.key(C), "ok": True})[0] == 400 and go(A, "hello", name="Tim (Host)") and p.names[A] == "Gast"
    go(A, "hello", name="Anna")
    assert go(A, "message", name="Anna", text="Hoi")["ok"] and go(B, "message", name="Boris", text="Bah")["ok"]
    assert go(B, "request", name="Boris", uri=SONG["uri"])["ok"]
    assert row(A)["msgs"] == 1 and row(B)["reqs"] == 1 and row(A)["here"] and row(C)["star"] == 1
    out = json.dumps([p.admin(), p.guest_list()], default=str)
    assert A not in out and B not in out and C not in out, "the phone's id stays in the Hub"
    print("ok  de gastenlijst", flush=True)

    # Muted: what waited is gone, nothing new comes in, the page doesn't offer it, and playing goes on.
    p.msg_now = {"id": "x", "voter": B, "name": "Boris", "text": "Bah", "photo": "", "until": 9e12}
    assert host(key=sp_hosts.key(B), mute=True)[0] == 200
    assert p.msg_now is None and [m["name"] for m in p.msgs] == ["Anna"] and not p.request_take(p.reqs[0]["id"])
    again()
    for a, b in (("message", {"text": "Nog een"}), ("message", {"photo": "data:image/jpeg;base64,/9j/", "text": ""}), ("request", {"uri": SONG["uri"]}),
                 ("emoji", {"taps": [3]}), ("rocket", {}), ("log", {}), ("rad", {"rule": "Bah"}), ("tek", {"join": True}), ("ink", {"id": "x", "at": 0, "ink": []})):
        assert go(B, a, name="Boris", **b)["ok"] is False, a
    assert len(p.msgs) == 1 and not p.emo and not hub.album
    s = hub.guest_state(B)
    assert not s["msg_on"] and not s["req_on"] and s["emo"] is None and hub.guest_state(A)["msg_on"]
    assert "ok" in go(B, "trivia", name="Boris", text="x") and "votes" in go(B, "vote")
    assert json.loads((pathlib.Path(d) / "hub.json").read_text())["guests"][B]["mute"] is True, "kept after a restart"
    cfg["tek_on"] = p.tek_on = True
    p.tek = {"id": "t", "voter": A, "name": "Anna", "word": "huis", "options": ["huis"], "ink": [["s", 1, 1, 5, 5]], "ink_n": 5,
             "start": time.time(), "until": time.time() + 60, "tries": {}, "right": [], "done": 0}
    p.tek_in.add(A)
    p.guests_seen.update({A: time.time(), B: time.time()})
    assert not go(B, "tek", name="Boris", join=True)["ok"] and B not in p.tek_in and p.tek_phase() == "draw"
    assert host(key=sp_hosts.key(A), mute=True)[0] == 200 and p.tek["ink"][-1] == ["c"] and A not in p.tek_in
    assert p.tek_phase() == "" and p.tek_pick(), "the turn is over, and neither of the two is ever picked"
    p.tek = None
    for v in (A, B):
        assert host(key=sp_hosts.key(v), mute=False)[0] == 200
    assert not cfg["guests"] and go(B, "message", name="Boris", text="Sorry")["ok"]
    assert host(key="weg", mute=True)[0] == 400
    # For a while: the guest sees how long, and it ends by itself.
    assert host(key=sp_hosts.key(B), mute=True, mins=10)[0] == 200 and p.muted(B) and 590 < hub.guest_state(B)["stil"] <= 600
    assert next(g for g in p.guest_list() if g["key"] == sp_hosts.key(B))["left"] > 590 and "stil" not in hub.guest_state(A)
    cfg["guests"][B]["until"] = time.time() - 1
    assert not p.muted(B) and hub.guest_state(B)["msg_on"] and "stil" not in hub.guest_state(B)
    assert not next(g for g in p.guest_list() if g["key"] == sp_hosts.key(B))["mute"] and not cfg["guests"]
    assert host(key=sp_hosts.key(B), mute=True, mins=7)[0] == 200 and 410 < hub.guest_state(B)["stil"] <= 420   # a time of the host's own
    for bad in (-1, 721, 2.5, "10", True):
        assert host(key=sp_hosts.key(B), mute=True, mins=bad)[0] == 400, bad
    assert host(key=sp_hosts.key(B), mute=True, mins=0)[0] == 200 and p.muted(B) and hub.guest_state(B)["stil"] is None   # without an end
    assert host(key=sp_hosts.key(B), mute=False)[0] == 200 and not cfg["guests"]
    again()
    assert go(B, "message", name="Boris", text="Sorry")["ok"]
    print("ok  stilzetten", flush=True)

    # Another name sticks, whatever the phone says, until the host gives the guest's own name back.
    p.add_points(B, "Boris", 50, "quiz")
    assert "Tim" in host(key=sp_hosts.key(B), name="tim")[1]["error"] and p.names[B] == "Boris"
    assert host(key=sp_hosts.key(B), name="  Bo<ris>\n Jansen ")[0] == 200
    assert p.top()[0][0] == row(B)["name"] == p.msgs[-1]["name"] == p.names[B]
    again()
    go(B, "hello", name="Lelijk")
    go(B, "message", name="Lelijk", text="Hallo")
    assert "Lelijk" not in json.dumps(p.admin(), default=str)
    assert host(key=sp_hosts.key(B), name="")[0] == 200 and go(B, "hello", name="Boris") and row(B)["name"] == "Boris" and not row(B)["own"]
    print("ok  andere naam", flush=True)

    # A name the phone sends: checked, tidied, and not one that another guest here has.
    D = "g-dave-000001"
    assert go(D, "name", name="asdfgh")["ok"] is False and go(D, "name", name="ANNA") == {"ok": False, "msg": "Er is al een Anna. Zet er een letter achter, zoals Anna B."}
    assert go(D, "name", name="  dave  de  wit ") == {"ok": True, "name": "Dave de Wit"} and p.names[D] == "Dave de Wit"
    assert go(D, "name", name="Tim") == {"ok": True, "name": "Tim"} and p.names[D] == "Gast" and hub.guest_state(D)["claim"]["name"] == "Tim"
    go(D, "hello", name="fuck you")   # a page from before this version, or a name that was stored
    assert p.names[D] == "Gast" and "Kies een andere" in hub.guest_state(D)["name_no"] and hub.guest_state(D)["claim"] is None
    assert hub.admin("guest", {"check": False})[0] == 200 and go(D, "name", name="Asdfgh")["name"] == "Asdfgh" and go(D, "name", name="Tim")["ok"] and p.names[D] == "Gast"
    assert hub.admin("guest", {"check": True})[0] == 200 and go(D, "name", name="Dave")["ok"] and not hub.guest_state(D)["name_no"]
    print("ok  namen op de gastenpagina", flush=True)

    # The helpers' page, over the network as it is used: its own PIN, and only what a helper may do.
    p.msgs, p.reqs, p.shown = [], [], []
    again()
    go(A, "message", name="Anna", text="Hoi"), go(A, "request", name="Anna", uri=SONG["uri"])
    m, r = p.msgs[0]["id"], p.reqs[0]["id"]
    web = H.HubServer(("127.0.0.1", 0), functools.partial(H.HubHandler, hub))
    threading.Thread(target=web.serve_forever, daemon=True).start()

    def call(path="", body=None, pin="5823", head="X-FeestDisplay-Hulp"):
        q = urllib.request.Request(f"http://127.0.0.1:{web.server_address[1]}/api/{path}", json.dumps(body).encode() if body is not None else None, {head: pin})
        try:
            with urllib.request.urlopen(q, timeout=5) as a:
                return a.status, json.load(a)
        except urllib.error.HTTPError as e:
            return e.code, json.load(e)
    cfg["pin"] = "7391"
    assert call("hulp")[0] == 403 and hub.admin("help-pin", {"pin": "7391"})[0] == 400 and hub.admin("help-pin", {"pin": "12"})[0] == 400
    assert hub.admin("help-pin", {"pin": "5823"})[1]["help_pin"] == "5823" and hub.admin("pin", {"pin": "5823"})[0] == 400
    code, s = call("hulp")
    assert code == 200 and s["msgs"][0]["text"] == "Hoi" and s["reqs"][0]["title"] == "Zomeravond" and not any(v in json.dumps(s) for v in (A, B, C, "7391", "5823"))
    assert call("admin/state", pin="5823", head="X-SpotiParty-Pin")[0] == 401 and call("hulp/pin", {"pin": "1"})[0] == 404 and call("hulp/answer", [1])[0] == 400
    assert call("hulp/answer", {"kind": "message", "id": m, "ok": True})[0] == 200 and [x["text"] for x in p.shown] == ["Hoi"]
    assert call("hulp/answer", {"kind": "message", "id": m, "ok": True}) == (409, {"error": "Iemand was je voor."})
    assert call("hulp/answer", {"kind": "request", "id": r, "ok": True})[0] == 200 and queued == [SONG["uri"]] and p.reqs[0]["state"] == "ok"

    def nee(uri):
        raise H.sp_spotify.SpotifyError("Spotify speelt nergens.")
    hub.spotify.queue = nee
    again()
    go(B, "request", name="Boris", uri=SONG["uri"])
    assert call("hulp/answer", {"kind": "request", "id": p.reqs[-1]["id"], "ok": True}) == (400, {"error": "Spotify speelt nergens."})
    again()
    go(B, "message", name="Boris", text="Weg ermee")
    assert call("hulp/mute", {"key": sp_hosts.key(B), "on": True})[0] == 200 and not p.msgs and p.muted(B)
    assert call("hulp/mute", {"key": sp_hosts.key(B), "on": False})[0] == 200 and not p.muted(B)
    assert row(C)["star"] == 1 and call("hulp/mute", {"key": sp_hosts.key(C), "on": True})[0] == 409 and not p.muted(C)
    assert not go(C, "approve", kind="message", id="x", ok=True).get("ok"), "a badge alone approves nothing"
    assert call("hulp/notice", {"text": "Pizza!", "style": "party", "seconds": 30, "targets": ["x"]})[1]["notice"] == {"text": "Pizza!"} and hub.notice["targets"] == []
    assert call("hulp/notice", {"text": " "})[0] == 400 and call("hulp/notice", {"text": "a", "seconds": "x"})[0] == 400
    assert call("hulp/notice-clear", {})[1]["notice"] is None and hub.notice is None
    with urllib.request.urlopen(f"http://127.0.0.1:{web.server_address[1]}/hulp", timeout=5) as page:
        assert b"#wait-list .m" in page.read(), "the dashboard's styles are in it"
    # Five wrong ones lock the helpers' page on that device, and only that page.
    assert [call("hulp", pin=x)[0] for x in ("1", "2", "3", "4", "é")] == [401] * 5 and call("hulp")[0] == 401
    assert call("admin/state", pin="7391", head="X-SpotiParty-Pin")[0] == 200
    hub.fails.clear()
    assert call("hulp")[0] == 200 and b"5823" not in hub.backup_zip() and hub.admin("cohosts", {"on": False})[0] == 200 and call("hulp")[0] == 403
    assert hub.admin("cohosts", {"on": True})[0] == 200 and hub.admin("help-pin", {"pin": ""})[0] == 200 and call("hulp")[0] == 403
    # The way there on the guest page: a helper's phone while the page is on, the host's always, nobody else's.
    import sp_hosts
    hub.cfg.update(cohosts_on=True, help_pin="5823", host="Mike", cohosts=[{"id": "aa112233", "name": "Hanna", "voter": "g-hanna-0001"}])
    assert sp_hosts.give(hub.cfg, "g-mike-00001", "host") == "Mike"
    way = lambda v: hub.guest_state(v)[1].get("help", "nee") if isinstance(hub.guest_state(v), tuple) else hub.guest_state(v).get("help", "nee")  # noqa: E731
    n = len(hub.party.msgs) + sum(r["state"] == "wait" for r in hub.party.reqs)
    assert [way(v) for v in ("g-hanna-0001", "g-mike-00001", "g-niemand-01")] == [n, n, "nee"]
    hub.cfg["help_pin"] = ""
    assert [way(v) for v in ("g-hanna-0001", "g-mike-00001")] == ["nee", n]
    # A role straight from the guest list: that phone is linked at once.
    q, K = hub.party, sp_hosts.key
    q.names["g-rol-000001"], q.names["g-rol-000002"] = "Roos", "Gast"
    assert hub.admin("guest", {"key": K("g-rol-000001"), "roles": ["jarig", "hulp"]})[0] == 200 and q.guest("g-rol-000001")["co"] == 5
    assert hub.admin("guest", {"key": K("g-rol-000001"), "roles": ["dj"]})[0] == 200 and q.guest("g-rol-000001")["co"] == 8 and q.names["g-rol-000001"] == "Roos"
    assert hub.admin("guest", {"key": K("g-rol-000001"), "name": "Roosje"})[0] == 200 and [x["name"] for x in hub.cfg["roles"]] == ["Roosje"] and q.guest("g-rol-000001")["co"] == 8
    assert hub.admin("guest", {"key": K("g-rol-000001"), "name": "Roos"})[0] == 200 and q.guest("g-rol-000001")["co"] == 8 and hub.cfg["roles"][0]["dj"]
    assert hub.admin("guest", {"key": K("g-rol-000002"), "roles": ["dj"]})[0] == 400
    q.names["g-rol-000003"] = "roos"
    assert "andere telefoon" in q.guest_set({"key": K("g-rol-000003"), "roles": ["jarig"]}) and q.guest("g-rol-000001")["co"] == 8
    assert hub.admin("guest", {"key": K("g-rol-000001"), "roles": []})[0] == 200 and q.guest("g-rol-000001")["co"] == 0
    print("ok  hulppagina", flush=True)
os._exit(0)
