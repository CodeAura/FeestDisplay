"""Tests for the house rules (hub/sp_rules.py): old lines, the limits, icons, and a rule with a time.

    python3 tools/test_rules.py
"""
import json
import pathlib
import sys
import tempfile
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import demo_hub as D  # noqa: E402

H = D.H
R = H.sp_rules

old = R.clean(["Schoenen uit", "", "  Roken   buiten "])           # the plain lines of 5.7 and before
assert [r["text"] for r in old] == ["Schoenen uit", "Roken buiten"] and all(r["on"] for r in old)
assert old == R.clean(["Schoenen uit", "Roken buiten"]) and R.clean(old) == old   # the ids stay the same
assert R.clean("a\nb")[1]["text"] == "b" and R.clean(None) == [] and R.clean({"x": 1}) == [] and R.clean([None, 3])[0]["text"] == "3"
many = R.clean([f"Regel {i}" for i in range(20)])
assert len(many) == R.MAX and sum(r["on"] for r in many) == R.SHOW
odd = R.clean([{"text": "x" * 99, "icon": "<svg>", "at": "25:00", "id": "../a"}, {"text": "b", "id": "aaaa"}, {"text": "c", "id": "aaaa"}])
assert len(odd[0]["text"]) == 60 and odd[0]["icon"] == "" and odd[0]["at"] == "" and len({r["id"] for r in odd}) == 3
assert [R.icon({"text": t}) for t in ("Schoenen uit", "Roken doen we buiten", "Muziek zachter", "Glas in de glasbak", "Iets anders")] == \
    ["footprints", "cigarette", "volume-1", "recycle", "megaphone"]
assert R.lines(R.clean([{"text": "Ramen dicht", "at": "23:00"}, {"text": "Uit", "on": False}])) == \
    {"rules": ["Ramen dicht · 23:00"], "rule_icons": ["door-closed"]}
assert R.plain("**Taart** om *acht* uur, <b>nu</b>: 2 * 3 * 4") == "Taart om acht uur, nu: 2 * 3 * 4"
print("ok  regels en iconen")

at = lambda s: time.strptime("2026-12-22 " + s, "%Y-%m-%d %H:%M")   # noqa: E731
rules = R.clean([{"id": "aaaa", "text": "Ramen dicht", "at": "23:50"}, {"id": "bbbb", "text": "Uit", "at": "23:50", "on": False}])
assert not R.due(rules, {}, at("23:49"), 0) and R.due(rules, {}, at("23:50"), 0)["id"] == "aaaa"
assert R.due(rules, {}, at("00:10"), 0) and not R.due(rules, {}, at("00:20"), 0)     # over midnight, half an hour at most
assert not R.due(rules, {"aaaa": ["23:50", 1000]}, at("23:55"), 1300)                # once an evening
assert R.due(rules, {"aaaa": ["23:50", 1000]}, at("23:50"), 1000 + 86400)            # and the next evening again
shown = {"zzzz": ["20:00", 1]}
R.just_set([], rules, shown, at("23:55"), 5)                                         # filled in too late: tomorrow
assert not R.due(rules, shown, at("23:56"), 60) and "zzzz" not in shown
print("ok  tijd")

H.sp_spotify.Spotify = D.FakeSpotify
data = pathlib.Path(tempfile.mkdtemp())
(data / "hub.json").write_text(json.dumps({"pin": "1234", "pin_chosen": True, "source": "spotify", "house_rules": ["Schoenen uit"]}))
hub = H.Hub(data, D.ROOT / "web", 8796)
hub.spotify.player = {"playing": True, "title": "x", "at": time.time()}
now = time.strftime("%H:%M")
hub.cfg["house_rules"] = R.clean([{"id": "aaaa", "text": "Ramen dicht", "at": now}])
hub._rules_tick(True)
assert hub.notice is None                                          # a break or another notice: wait
hub.spotify.player["playing"] = False
hub._rules_tick(False)
assert hub.notice is None                                          # no music, no party
hub.spotify.player["playing"] = True
hub._rules_tick(False)
assert hub.notice["text"] == "Ramen dicht" and hub.notice["label"] == "Huisregel" and hub.notice["icon"] == "door-closed"
hub.notice = None
hub._rules_tick(False)
assert hub.notice is None                                          # only once
print("ok  op de schermen")
