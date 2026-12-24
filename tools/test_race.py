"""Tests for the Pakjesrace: only with Christmas, the start line, tapping, the finish and the points.

    python3 tools/test_race.py
"""
import datetime
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "hub"))
import sp_party as P  # noqa: E402
import sp_race as R  # noqa: E402

at = lambda *d: datetime.datetime(*d).timestamp()
clock = [at(2026, 12, 24, 20)]
P.time.time = lambda: clock[0]
V = [f"voter-{i:04d}" for i in range(20)]


def fresh(n=3, day=(2026, 12, 24, 20)):
    clock[0] = at(*day)
    p = P.Party({})
    assert p.set_race(True) == ""
    for i in range(n):
        p.guests_seen[V[i]] = clock[0] + 9999
        assert p.race_join(V[i], f"Gast {i}", True)["ok"]
    return p


# Every day of two years: there from 19 to 27 December, and on no other day.
d = datetime.date(2026, 1, 1)
while d.year < 2028:
    assert R.season(at(d.year, d.month, d.day, 12)) == ("12-19" <= d.isoformat()[5:] <= "12-27"), d
    d += datetime.timedelta(1)
assert R.season(at(2026, 12, 27, 23, 59)) and not R.season(at(2026, 12, 28, 0, 0))
print("ok  data")

# Out of season: it can't be started, and nobody sees it.
clock[0] = at(2026, 12, 28)
p = P.Party({})
assert "27 december" in p.set_race(True) and not p.race_on and p.games_on() == []
assert p.race_start() and not p.race_join(V[0], "Lisa", True)["ok"]
assert p.admin()["race_season"] is False and not p.guest(V[0])["race_on"] and "race" not in (p.screen(int(clock[0] * 1000)) or {})
# Still on when Christmas ends: gone by itself, also in the middle of a race.
p = fresh(day=(2026, 12, 27, 23, 59, 50))
assert p.race_start() == "" and p.race_phase() == "ready"
clock[0] += 15
p.games_auto()
assert not p.race_on and p.race is None and p.games_on() == [] and p.race_screen() == {"id": ""}
assert not p.race_tap(V[0], "x", 5)["ok"]
print("ok  na kerst weg")

# One game at a time.
p = fresh()
p.set_wod(True)
assert p.games_on() == ["wod"]
p.set_race(True)
assert p.games_on() == ["race"]

# The start line: joining until the start, leaving too; not twice.
p = fresh(2)
assert p.race_start() == "" and p.race_start()
rid = p.race["id"]
p.guests_seen[V[2]] = clock[0]
p.race_join(V[2], "Laat", True); p.race_join(V[2], "Laat", True); p.race_join(V[1], "", False)
assert [r[0] for r in p.race_screen()["runners"]] == ["Gast 0", "Laat"]
assert not p.race_tap(V[0], rid, 5)["ok"]                       # too soon
clock[0] += R.READY_S + 1
p.race_join(V[1], "Gast 1", True)
assert len(p.race["runners"]) == 2 and p.race_phase() == "run"   # too late: the next race
assert not p.race_tap(V[1], rid, 5)["ok"] and not p.race_tap(V[0], "ander", 5)["ok"]
for bad in ("9", None, True, 3.5, [1]):
    assert not p.race_tap(V[0], rid, bad)["ok"]
p.race_prize("  Eerste   cadeautje " + "x" * 99)
assert p.race_screen()["prize"].startswith("Eerste cadeautje x") and len(p.race_screen()["prize"]) == 60 and p.guest(V[0])["race_prize"]
p.race_prize("")
assert p.admin()["race_prize"] == ""
print("ok  aan de start")

# Tapping: a script doesn't win, totals never go back, and the finish gives points.
assert p.race_tap(V[0], rid, 10 ** 9)["n"] <= R.MAX_RATE + 2
n = p.race_tap(V[0], rid, 12)["n"]
assert p.race_tap(V[0], rid, 3)["n"] == n >= 12 and p.race_tap(V[0], rid, -5)["n"] == n
clock[0] += 14
assert p.race_tap(V[2], rid, R.GOAL)["place"] == 1 and p.race_phase() == "run"
clock[0] += 1
assert p.race_tap(V[0], rid, R.GOAL + 50) == {"ok": True, "n": R.GOAL, "place": 2}
assert p.race_phase() == "done"                                 # everyone is there: no waiting for the clock
s = p.race_screen()
assert [r[0] for r in s["runners"]] == ["Laat", "Gast 0"]
assert p.scores[V[2]]["race"] == 100 and p.scores[V[0]]["race"] == 60
p.race_tick(); p.race_tick()
assert p.scores[V[2]]["pts"] == 100                             # once
assert not any(v in json.dumps([p.screen(int(clock[0] * 1000)), p.guest(V[0])["race"], p.admin()["race"]]) for v in V)
assert p.guest(V[0])["race"]["place"] == 2
clock[0] += R.SHOW_S + 1
assert p.race_phase() == "" and p.guest(V[0])["race"] is None and p.race_start() == ""
print("ok  finish en punten")

# Time's up: who came furthest, sooner when equal; who never tapped gets no place.
p = fresh(4)
p.race_start(); rid = p.race["id"]
clock[0] += R.READY_S + 20
p.race_tap(V[1], rid, 80); clock[0] += 1; p.race_tap(V[2], rid, 80); p.race_tap(V[0], rid, 40)
clock[0] += 30
p.games_auto()
assert [(r[0], r[2]) for r in p.race_screen()["runners"]] == [("Gast 1", 1), ("Gast 2", 2), ("Gast 0", 3), ("Gast 3", 0)]
assert V[3] not in p.scores
# More guests than lanes: who hasn't raced yet goes first the next time.
p = fresh(20)
p.race_start()
left = set(V) - {r["voter"] for r in p.race["runners"]}
assert len(p.race["runners"]) == R.LANES and len(left) == 4
clock[0] += 100; p.race_tick(); clock[0] += 100
assert p.race_start() == "" and left <= {r["voter"] for r in p.race["runners"]}
print("ok  tijd en volle baan")
