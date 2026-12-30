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
assert S.update(cfg, {"add": "  Sanne "}) == "" and names(cfg) == ["Mike", "Sanne"]
assert S.update(cfg, {"add": "sanne"}) and S.update(cfg, {"add": "MIKE"}) and S.update(cfg, {"add": " "})
assert S.update(cfg, {"add": "Tim"}) == "" and names(cfg) == ["Mike", "Sanne", "Tim"]
assert names({"cohosts": cfg["cohosts"], "cohosts_on": True}) == ["Sanne", "Tim"]
for n in ("A", "B"):
    assert S.update(cfg, {"add": n}) == ""
assert "hooguit 4" in S.update(cfg, {"add": "C"})
assert S.clean(None) == [] and S.clean({"x": 1}) == [] and S.clean(["<b>Eva</b>"])[0]["name"] == "bEva/b"
assert [m["co"] for m in S.marks(cfg)] == [False, True, True, True, True] and len({m["c"] for m in S.marks(cfg)}) == 5
print("ok  namen")

p = sp_party.Party(cfg)
real, fake, tim = "voter-real-sanne", "voter-fake-sanne", "voter-tim-00000"
row, co_tim = p.admin()["cohosts"][:2]
assert not row["linked"] and row["maybe"] == []
# Their names are kept free, however someone writes them; other names are not touched.
for n in ("Sanne", "SANNE!", " s a n n e", "Sánne", "Sanne (Host)", "Hulp Sanne"):
    assert p.free_name(fake, n) == "Gast" and p.claims == {fake: row["id"]}, n
for n in ("Sanne B", "Susanne", "Bo", "Gijs"):
    assert p.free_name(fake, n) == n and not p.claims, n
# A guest who was there before the host added the name asks for it by itself, and is Gast until the host said yes.
for v, n, pts in ((real, "Sanne", 9), (fake, "sanne", 20), (tim, "Tim", 5)):
    p.names[v] = n
    p.add_points(v, n, pts, "quiz")
    p.seen(v)
    p.guest(v)
assert p.top() == [["Gast", 20], ["Gast", 9], ["Gast", 5]]
c = p.admin()["cohosts"]
assert len(c[0]["maybe"]) == 2 and c[1]["maybe"] == [{"key": S.key(tim), "code": S.code(tim)}] and p.guest(tim)["claim"] == {"name": "Tim", "code": S.code(tim), "no": False}
assert len(p.admin()["claims"]) == 3 and 10 <= S.code(real) <= 99
assert p.claim_answer("nope", True) and p.claim_answer(S.key(fake), False) == "" and p.guest(fake)["claim"]["no"] is True
assert p.claim_answer(S.key(real), True) == "" and p.claim_answer(S.key(tim), True) == ""
assert p.top() == [["Gast", 20], ["Sanne", 9, 1], ["Tim", 5, 1]] and p.admin()["cohosts"][0] == {**row, "linked": True} and p.admin()["claims"] == []
assert p.free_name(real, "SANNE") == "Sanne" and p.free_name(fake, "sanne") == "Gast" and p.free_name(real, "Tim") == "Gast" and p.free_name(real, "Sanne") == "Sanne"
g = {v: json.dumps(p.guest(v)) for v in (real, fake)}
assert json.loads(g[real])["co"] == 1 and json.loads(g[fake])["co"] == 0
assert not any(real in t or fake in t for t in [g[fake], json.dumps(p.screen(0)), json.dumps(p.admin(), default=str)])
assert S.update(cfg, {"loose": co_tim["id"]}) == "" and p.guest(tim)["co"] == 0 and p.guest(tim)["claim"]   # another phone may be Tim now
assert S.update(cfg, {"loose": "x"}) and p.claim_answer(S.key(tim), True) == "" and p.guest(tim)["co"] == 1
assert S.update(cfg, {"person": "Tim", "roles": ["mede-host"]}) == "" and p.guest(tim)["co"] == 3 and p.top()[2] == ["Tim", 5, 3] and p.admin()["cohosts"][1]["co"] is True
assert [m["co"] for m in S.marks(cfg)] == [0, 1, 3, 1, 1] and p.free_name(fake, "Tim (Mede-host)") == p.free_name(fake, "cohost Tim") == "Gast" and "Tim" in p.helpers_here()
assert S.update(cfg, {"person": "tim", "roles": ["hulp"]}) == "" and p.guest(tim)["co"] == 1
print("ok  beschermde namen")
jo = "voter-jo-000000"
who = lambda n: next(x for x in p.admin()["people"] if x["name"] == n)  # noqa: E731
assert S.update(cfg, {"person": " Jo ", "roles": ["jarig"], "more": True}) == "" and S.update(cfg, {"person": "sanne", "roles": ["dj"], "more": True}) == ""
assert who("Jo")["roles"] == ["jarig"] and who("Sanne")["roles"] == ["hulp", "dj"] and len(p.admin()["people"]) == 5
assert p.free_name(jo, "JO!") == "Gast" and p.free_name(fake, "DJ Sanne") == "Gast" and p.guest(real)["co"] == 1 + 8   # a helper and the DJ
p.seen(jo)
assert next(c for c in p.admin()["claims"] if c["what"] == "jarig")["name"] == "Jo" and p.claim_answer(S.key(jo), True) == ""
assert p.guest(jo)["co"] == 4 and p.names[jo] == "Jo" and "Jo" not in p.helpers_here() and jo not in p._helpers() and "Sanne" in p.helpers_here()
assert who("Jo")["linked"] and who("Sanne")["linked"] and not any(v in json.dumps(p.admin(), default=str) for v in (jo, real))
assert p.help_mute(S.key(jo), True) == "" and p.muted(jo) and p.help_mute(S.key(jo), False) == "" and p.help_mute(S.key(real), True)
# Helpers off for a party: their names stay on the list, the other badges stay on.
assert S.update(cfg, {"on": False}) == "" and p.guest(jo)["co"] == 4 and p.guest(real)["co"] == 8 and who("Sanne")["off"] and not who("Jo")["off"]
assert S.give(cfg, jo, who("Jo")["id"]) == "Jo" and len(S.stored(cfg)) == 4 and S.update(cfg, {"on": True}) == ""      # linking meanwhile keeps them
# The phone goes along when somebody's roles change; without any role they are off the list and the name is free.
assert S.update(cfg, {"person": "Sanne", "roles": ["dj"]}) == "" and p.guest(real)["co"] == 8 and who("Sanne")["roles"] == ["dj"]
assert S.update(cfg, {"person": "Sanne", "roles": ["dj", "mede-host"]}) == "" and p.guest(real)["co"] == 3 + 8
assert "hooguit 4" in S.update(cfg, {"person": "Jo", "roles": ["jarig", "hulp"]}) and who("Jo")["roles"] == ["jarig"] and p.guest(jo)["co"] == 4
assert S.update(cfg, {"person": "Jo", "roles": []}) == "" and p.guest(jo)["co"] == 0 and p.free_name(jo, "Jo") == "Jo"
# Two birthdays, one of them the host's; the host is no helper.
assert S.update(cfg, {"person": "mike", "roles": ["jarig"]}) == "" and S.update(cfg, {"person": "Bo", "roles": ["jarig"]}) == "" and S.host_star(cfg) == 2 + 4
assert p.admin()["host_roles"] == ["jarig"] and who("Bo")["roles"] == ["jarig"] and S.update(cfg, {"person": "Mike", "roles": ["hulp"]}) == "Mike is de host."
assert S.update(cfg, {"person": "sanne", "roles": ["hulp", "dj"]}) == "" and who("Sanne")["roles"] == ["hulp", "dj"]   # keeps its capital
assert S.update(cfg, {"person": " ", "roles": ["dj"]}) and S.update(cfg, {"person": "Mike", "roles": []}) == "" and S.update(cfg, {"person": "Bo", "roles": []}) == ""
row = who("Sanne")
assert S.update(cfg, {"person": "Sanne", "roles": ["hulp"]}) == "" and S.host_star(cfg) == 2 and cfg["roles"] == [] and p.guest(real)["co"] == 1
row = {**row, "id": S.stored(cfg)[[c["name"] for c in S.stored(cfg)].index("Sanne")]["id"]}
print("ok  jarig en DJ")
assert S.update(cfg, {"add": "Eva"}) and p.guest("voter-anders-1")["co"] == 0
assert S.update(cfg, {"del": row["id"]}) == "" and names(cfg) == ["Mike", "Tim", "A", "B"]
assert [len(t) for t in p.top()] == [2, 2, 3]
assert S.update(cfg, {"on": False}) == "" and S.host(cfg) == "Mike" and S.marks(cfg) == [] and not S.stars(cfg)
assert all(len(t) == 2 for t in p.top()) and p.guest(tim)["co"] == 0 and p.guest(tim)["hosts"] == []
a = p.admin()
assert a["cohosts_on"] is False and [c["name"] for c in a["cohosts"]] == ["Tim", "A", "B"]          # off: the names stay
assert S.update(cfg, {"on": True}) == "" and names(cfg) == ["Mike", "Tim", "A", "B"] and len(p.top()[2]) == 3
print("ok  uit en weer aan")
assert S.update(cfg, {"on": False}) == "" and not p.admin()["host_star"]["linked"]
p.names["voter-mike"] = "mike"
p.add_points("voter-mike", "mike", 99, "quiz")
p.seen("voter-mike")
assert p.guest("voter-mike")["co"] == 0 and p.admin()["claims"][0]["what"] == "host" and p.claim_answer(S.key("voter-mike"), True) == ""
assert p.guest("voter-mike")["co"] == 2 and p.top(1) == [["Mike", 99, 2]] and p.admin()["host_star"]["linked"]      # also without helpers
assert "voter-mike" not in json.dumps([p.admin()["host_star"], p.top()])
assert S.update(cfg, {"loose": "host"}) == "" and p.guest("voter-mike")["co"] == 0
assert S.give(cfg, "voter-mike", "host") == "Mike" and p.guest("voter-mike")["co"] == 2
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
