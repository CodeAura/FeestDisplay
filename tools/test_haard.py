"""Test for the fireplace behind the music: off until the host turns it on, only with the Christmas decoration, with its own switch for the crackling.

    python3 tools/test_haard.py
"""
import os
import pathlib
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402
import sp_party as P  # noqa: E402

with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    see = lambda: hub.screen_poll({"id": "tv-een", "name": "tv"}, "192.168.1.9")[1]["fire"]  # noqa: E731
    hub.cfg["decor"] = "kerst"
    assert see() is None and hub.party.admin()["fire_on"] is False
    assert hub.admin("party", {"fire_on": True})[0] == 200 and see()["sound"] is True
    assert hub.admin("party", {"fire_sound": False})[0] == 200 and see()["sound"] is False
    assert hub.party.admin()["fire_on"] is True and hub.party.admin()["fire_sound"] is False
    for other in ("oudnieuw", "off"):
        hub.cfg["decor"] = other
        assert see() is None, other
    hub.cfg["decor"] = "kerst"
    assert see() and hub.admin("party", {"fire_on": False})[0] == 200 and see() is None
    assert "haard.js" in (ROOT / "web/index.html").read_text("utf-8") and "haard.js" in (ROOT / "tools/build_ha.py").read_text("utf-8")
    print("ok  haardvuur", flush=True)

    hub.admin("party", {"fire_on": True})
    p = hub.party
    assert see()["socks"] == [] and see()["full"] is False
    hub.guest_state("g-lisa-0000001")                                         # a phone without a name yet: no stocking
    assert see()["socks"] == []
    hub.guest_action("hello", {"voter": "g-lisa-0000001", "name": "  Lisa \n"})
    assert see()["socks"] == ["Lisa"], see()
    p.guests_seen["g-lisa-0000001"] -= 4 * 3600                              # gone home
    assert see()["socks"] == []
    hub.admin("party", {"fire_socks": False, "fire_full": True})
    assert see()["socks"] is None and see()["full"] is True
    print("ok  kerstsokken", flush=True)

    now = __import__("time").time
    assert hub.guest_state("g-lisa-0000001")["fire"] is None                  # no music: the hearth is out, nothing to throw at
    assert hub.guest_action("log", {"voter": "g-lisa-0000001", "name": ""})[1] == {"ok": False, "wait": 0}
    plays = lambda on: setattr(hub.spotify, "player", {"title": "Lied", "artist": "Zanger", "playing": on, "at": now() + 60})  # noqa: E731
    plays(False)
    assert hub.guest_state("g-lisa-0000001")["fire"] is None
    plays(True)
    n = see()["logs"]["n"]
    assert hub.guest_state("g-lisa-0000001")["fire"] == {"wait": 0} and hub.guest_page_on()
    throw = lambda v, name="": hub.guest_action("log", {"voter": v, "name": name})[1]  # noqa: E731
    assert throw("g-lisa-0000001") == {"ok": True, "wait": 30} and see()["logs"] == {"n": n + 1, "items": [[n + 1, "Lisa", ""]]}
    again = throw("g-lisa-0000001")
    assert again["ok"] is False and 28 <= again["wait"] <= 30 and see()["logs"]["n"] == n + 1
    assert hub.guest_state("g-lisa-0000001")["fire"]["wait"] >= 28
    assert throw("g-zonder-naam1")["ok"] and see()["logs"]["items"][-1][1] == "Iemand"
    assert throw("g-derde-000001", "Bo")["ok"] and throw("g-vierde-00001", "Ed")["ok"]
    assert throw("g-vijfde-00001", "Al") == {"ok": False, "wait": 5}          # enough wood for now
    for log in p.logs.items:
        log[2] -= 9
    assert see()["logs"]["items"] == [] and p.toss(p.logs, "g-lisa-0000001", "", __import__("time").time() + 31)["ok"]
    hub.admin("party", {"fire_logs": False})
    assert see()["logs"] is None and hub.guest_state("g-lisa-0000001")["fire"] is None and throw("g-zesde-000001") == {"ok": False, "wait": 0}
    hub.admin("party", {"fire_logs": True})
    hub.cfg["decor"] = "oudnieuw"
    assert hub.guest_state("g-lisa-0000001")["fire"] is None and not throw("g-zesde-000001")["ok"] and not hub.guest_page_on()
print("ok  hout op het vuur", flush=True)

with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    see = lambda: hub.screen_poll({"id": "tv-een", "name": "tv"}, "192.168.1.9")[1]["rockets"]  # noqa: E731
    shoot = lambda v, name="": hub.guest_action("rocket", {"voter": v, "name": name})[1]  # noqa: E731
    hub.cfg["decor"] = "oudnieuw"
    assert see() is None and hub.guest_state("g-lisa-0000001")["rocket"] is None and not shoot("g-lisa-0000001", "Lisa")["ok"]   # off until the host turns it on
    hub.admin("party", {"rockets": True})
    assert hub.guest_page_on() and hub.guest_state("g-lisa-0000001")["rocket"]["wait"] == 0
    n = see()["n"]
    assert shoot("g-lisa-0000001", "Lisa") == {"ok": True, "wait": 20}
    assert see() == {"n": n + 1, "items": [[n + 1, "Lisa", "", None, "", 1]], "names": ["Lisa"], "finale": {"n": see()["finale"]["n"], "items": []}}, see()
    assert not shoot("g-lisa-0000001")["ok"] and hub.guest_state("g-lisa-0000001")["rocket"]["wait"] >= 18
    hub.cfg["decor"] = "kerst"
    assert see() is None and not shoot("g-bo-00000001", "Bo")["ok"]
    print("ok  siervuurwerk met namen", flush=True)

    p, t = P.Party({}), 5000.0
    wish = lambda v, w, at: (p.shoot(v, v[:4], w, 2027, at), p.rockets.items[-1][3])[1]  # noqa: E731
    assert wish("anna-0000001", 1, t) == "Gelukkig 2027!" and wish("bram-0000001", 0, t + 1) == "Proost!"
    for k, bad in enumerate((None, -1, 99, "0", True, 1.0, [0])):              # only the Hub's own wishes
        assert wish(f"x{k}00-0000001", bad, t + 100 + 20 * k) == "", bad
    own = lambda v, c, s, at: (p.shoot(v, v[:4], None, 2027, at, color=c, shape=s), p.rockets.view(at)["items"][-1][2:5])[1]  # noqa: E731
    assert own("kleur-000001", 0, 5, t + 400) == ["", 45, "heart"] and own("kleur-000002", 5, 2, t + 401) == ["", 212, "rain"]
    for k, bad in enumerate((None, -1, 99, "0", True, 1.0, [0], {})):
        assert own(f"k{k}00-0000001", bad, bad, t + 500 + 20 * k) == ["", None, ""], bad
    p = P.Party({})
    p.shoot("anna-0000001", "Anna", None, 2027, t); p.shoot("bram-0000001", "Bram", None, 2027, t + 5)
    assert p.finale(t + 20)["items"] == []                                     # two is not enough
    p.shoot("anna-0000001", "Anna", None, 2027, t + 21); p.shoot("anna-0000001", "Anna", None, 2027, t + 22); p.shoot("bram-0000001", "Bram", None, 2027, t + 25)
    assert not p.finale_at                                                     # nor is one of them twice
    p.shoot("cees-0000001", "Cees", None, 2027, t + 26); p.shoot("dirk-0000001", "Dirk", None, 2027, t + 28)
    assert p.finale(t + 29)["items"] == []                                     # others can still join
    assert [x[1] for x in p.finale(t + 30)["items"]] == [["Anna", "Bram", "Cees", "Dirk"]]
    for k, v in enumerate(("anna", "bram", "cees")):
        assert p.shoot(v + "-0000001", v, None, 2027, t + 50 + k)["ok"]
    assert not p.finale_at and p.finale(t + 60)["items"] == []                 # not again so soon
    p = P.Party({})
    for k in range(11):                                                        # each next one bigger, and the finale knows how many they were
        assert p.shoot(f"gast{k:02d}-000001", f"G{k}", None, 2027, t + k * .4)["ok"] and p.rockets.view(t + 4)["items"][-1][5] == k + 1
    (_, names, _, crew), = p.finale(t + 9)["items"]
    assert crew == 11 and names == [f"G{k}" for k in range(3, 11)], (crew, names)
    p.shoot("later-000001", "Later", None, 2027, t + 40); assert p.rockets.view(t + 40)["items"][-1][5] == 1
print("ok  wensen en samen knallen", flush=True)

with tempfile.TemporaryDirectory() as d:   # put ready for midnight
    import time
    at = time.mktime((2027, 1, 1, 0, 0, 0, 0, 0, -1))
    p = P.Party({})
    put = lambda v, when, **k: p.prepare(v + "-00000001", v.title(), now=at + when, **k)  # noqa: E731
    assert not p.ready_open(at - 1801) and p.ready_open(at - 1800) and p.ready_open(at - 11) and not p.ready_open(at - 10)
    assert not put("anna", -1900)["ok"] and not put("anna", -5)["ok"] and not put("anna", 60)["ok"]
    assert put("anna", -1700, wish=0, color=0, shape=5) == {"ok": True, "mine": [0, 0, 5], "n": 1}
    assert put("anna", -1600, wish=1, color=5, shape=2)["n"] == 1 and put("bram", -1500, wish="x", color=99, shape=True)["mine"] == [None, None, None]
    assert put("cees", -1400)["n"] == 3 and put("cees", -1300, off=True) == {"ok": True, "mine": None, "n": 2}
    assert p.ready_view(2027, at - 121) == []                                  # the screens get them just before
    assert p.ready_view(2027, at - 60) == p.ready_view(2027, at + 1) == [["Anna", "Gelukkig 2027!", 212, "rain"], ["Bram", "", None, ""]]
    p.cfg["guests"] = {"bram-00000001": {"mute": True}}
    assert [x[0] for x in p.ready_view(2027, at - 60)] == ["Anna"]
    p.cfg["guests"] = {}
    for k in range(60):
        put(f"gast{k:02d}", -1000)
    assert len(p.ready) == p.READY_ROOM and "genoeg" in put("laat", -900)["msg"] and put("anna", -900, wish=2)["ok"]   # full, but whoever is in may change
    assert p.ready_view(2027, at + 301) == [] and p.ready == {}                # over: nothing is left for next year
    p.ready_tell(at - 1801); assert not p.mile
    p.ready_tell(at - 1799); m = p.mile; assert (m["kind"], m["n"], m["small"]) == ("ready", 30, "Nog een half uur tot 2027")
    p.ready_tell(at - 1700); p.ready_tell(at - 1000); assert p.mile is m       # told once
    p.ready_tell(at - 899); m = p.mile; assert (m["n"], m["small"]) == (15, "Nog een kwartier tot 2027")
    p.ready_tell(at - 500); assert p.mile is m
    p.ready_tell(at - 290); assert p.mile["n"] == 5
    m = p.mile; p.ready_tell(at - 60); p.ready_tell(at + 10); assert p.mile is m
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    hub.cfg["decor"] = "oudnieuw"; hub.admin("party", {"rockets": True})
    ask = lambda **k: hub.guest_action("rocket", {"voter": "g-lisa-0000001", "name": "Lisa", **k})[1]  # noqa: E731
    hub.party.ready_at = lambda now=None: time.time() + 60
    assert hub.guest_state("g-lisa-0000001")["rocket"]["ready"] == {"mine": None, "n": 0}
    assert ask(ready=True, wish=0, color=1, shape=1)["ok"] and hub.guest_state("g-lisa-0000001")["rocket"]["ready"] == {"mine": [0, 1, 1], "n": 1}
    assert hub.screen_poll({"id": "tv-een", "name": "tv"}, "192.168.1.9")[1]["rockets"]["ready"] == [["Lisa", "Proost!", 24, "mum"]]
    assert hub.party.rockets.items == [] and ask(ready=False)["mine"] is None  # it did not go up yet
print("ok  klaargezet voor middernacht", flush=True)
os._exit(0)
