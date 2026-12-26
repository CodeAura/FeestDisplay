"""Tests for the helpers (hub/sp_hosts.py): names, the star, and that a guest's phone id never leaves the Hub.

    python3 tools/test_hosts.py
"""
import json
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "hub"))
import sp_hosts as S  # noqa: E402
import sp_party  # noqa: E402

names = lambda c: [m["n"] for m in S.marks(c)]  # noqa: E731
assert S.host({}) == "" and S.host({"host": " Mike "}) == "Mike" and S.marks({"host": "Mike"}) == []
cfg = {"host": "Mike", "cohosts_on": True}
assert S.update(cfg, {"add": "  Sanne "}, {}) == "" and names(cfg) == ["Mike", "Sanne"]
assert S.update(cfg, {"add": "sanne"}, {}) and S.update(cfg, {"add": "MIKE"}, {}) and S.update(cfg, {"add": " "}, {})
assert S.update(cfg, {"add": "Tim"}, {}) == "" and names(cfg) == ["Mike", "Sanne", "Tim"]
assert names({"cohosts": cfg["cohosts"], "cohosts_on": True}) == ["Sanne", "Tim"]
for n in ("A", "B"):
    assert S.update(cfg, {"add": n}, {}) == ""
assert "hooguit 4" in S.update(cfg, {"add": "C"}, {})
assert S.clean(None) == [] and S.clean({"x": 1}) == [] and S.clean(["<b>Eva</b>"])[0]["name"] == "bEva/b"
assert [m["co"] for m in S.marks(cfg)] == [False, True, True, True, True] and len({m["c"] for m in S.marks(cfg)}) == 5
print("ok  namen")

p = sp_party.Party(cfg)
real, fake, tim = "voter-real-sanne", "voter-fake-sanne", "voter-tim-00000"
for v, n, pts in ((real, "Sanne", 9), (fake, "sanne", 20), (tim, "Tim", 5)):
    p.names[v] = n
    p.add_points(v, n, pts, "quiz")
row, co_tim = p.admin()["cohosts"][:2]
assert row["star"] and not row["linked"] and len(row["maybe"]) == 2          # appointed in the Hub: a helper at once
for v in (fake, real, tim):
    p.guest(v)
assert p.top() == [["sanne", 20], ["Sanne", 9], ["Tim", 5, 1]]                # two of them: the host picks; one Tim: by itself
assert S.update(cfg, {"star": row["id"], "key": "nope"}, p.names) and S.update(cfg, {"star": "x", "key": ""}, p.names)
assert S.update(cfg, {"star": row["id"], "key": S.key(real)}, p.names) == ""
assert p.top() == [["sanne", 20], ["Sanne", 9, 1], ["Tim", 5, 1]] and p.admin()["cohosts"][0] == {**row, "linked": True, "maybe": []}
g = {v: json.dumps(p.guest(v)) for v in (real, fake)}
assert json.loads(g[real])["co"] == 1 and json.loads(g[fake])["co"] == 0
assert not any(real in t or fake in t for t in [g[fake], json.dumps(p.screen(0)), json.dumps(p.admin()["cohosts"])])
assert S.update(cfg, {"star": co_tim["id"], "key": ""}, p.names) == "" and p.guest(tim)["co"] == 0   # taken away: stays away
assert S.update(cfg, {"star": co_tim["id"], "key": "auto"}, p.names) == "" and p.guest(tim)["co"] == 1
assert S.update(cfg, {"add": "Eva"}, p.names) and p.guest("voter-anders-1")["co"] == 0
assert S.update(cfg, {"del": row["id"]}, p.names) == "" and names(cfg) == ["Mike", "Tim", "A", "B"]
assert [len(t) for t in p.top()] == [2, 2, 3]
assert S.update(cfg, {"on": False}, {}) == "" and S.host(cfg) == "Mike" and S.marks(cfg) == [] and not S.stars(cfg)
assert all(len(t) == 2 for t in p.top()) and p.guest(tim)["co"] == 0 and p.guest(tim)["hosts"] == []
a = p.admin()
assert a["cohosts_on"] is False and [c["name"] for c in a["cohosts"]] == ["Tim", "A", "B"]          # off: the names stay
assert S.update(cfg, {"on": True}, {}) == "" and names(cfg) == ["Mike", "Tim", "A", "B"] and len(p.top()[2]) == 3
print("ok  uit en weer aan")
assert S.update(cfg, {"on": False}, {}) == "" and p.admin()["host_star"]["star"] and not p.admin()["host_star"]["linked"]
p.names["voter-mike"] = "mike"
p.add_points("voter-mike", "mike", 99, "quiz")
assert p.guest("voter-mike")["co"] == 2 and p.top(1) == [["mike", 99, 2]] and p.admin()["host_star"]["linked"]      # also without helpers
assert "voter-mike" not in json.dumps([p.admin()["host_star"], p.top()])
assert S.update(cfg, {"star": "host", "key": ""}, p.names) == "" and p.guest("voter-mike")["co"] == 0
assert S.update(cfg, {"star": "host", "key": S.key("voter-mike")}, p.names) == "" and p.guest("voter-mike")["co"] == 2
cfg["host"] = "Lotte"                                                                                                 # another host: starts over
assert p.guest("voter-mike")["co"] == 0 and not p.admin()["host_star"]["linked"]
cfg["host"] = ""
assert p.admin()["host_star"] is None and S.stars(cfg) == {}
p.shown, p.msg_now = [{"id": "h1", "voter": "host", "name": "Mike (Host)", "text": "Hoi", "photo": ""}], None   # from the dashboard
m = p.screen(0)["msg"]
assert (m["name"], m["co"]) == ("Mike", 2)
print("ok  de badge van de host")
print("ok  de badge, en geen telefoon-id naar buiten")
sys.stdout.flush()
os._exit(0)
