"""Tests for Vuurpijl op scherp: only with New Year, signing up, stopping in time, the bang and the points.

    python3 tools/test_pijl.py
"""
import datetime
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "hub"))
import sp_party as P  # noqa: E402
import sp_pijl as R  # noqa: E402

at = lambda *d: datetime.datetime(*d).timestamp()
clock = [at(2026, 12, 31, 21)]
P.time.time = lambda: clock[0]
V = [f"voter-{i:04d}" for i in range(5)]


def fresh(n=3, day=(2026, 12, 31, 21), boom=12.0):
    """A round with n guests that goes off after boom seconds."""
    clock[0] = at(*day)
    p = P.Party({})
    assert p.set_pijl(True) == ""
    for i in range(n):
        p.guests_seen[V[i]] = clock[0] + 9999
        assert p.pijl_join(V[i], f"Gast {i}", True)["ok"]
    assert p.pijl_start() == "" and p.pijl_start()
    p.pijl["boom"] = p.pijl["go"] + boom
    return p, p.pijl["id"]


# Every day of two years.
d = datetime.date(2026, 1, 1)
while d.year < 2028:
    day = d.isoformat()[5:]
    assert R.season(at(d.year, d.month, d.day, 12)) == (day >= "12-28" or day <= "01-02"), d
    d += datetime.timedelta(1)
assert R.season(at(2027, 1, 2, 23, 59)) and not R.season(at(2027, 1, 3, 0, 0))
clock[0] = at(2026, 12, 24)
p = P.Party({})
assert "2 januari" in p.set_pijl(True) and not p.pijl_on and p.pijl_start() and not p.pijl_join(V[0], "Lisa", True)["ok"]
assert p.admin()["pijl_season"] is False and not p.guest(V[0])["pijl_on"]
p, rid = fresh(day=(2027, 1, 2, 23, 59, 45))
clock[0] += 16
p.games_auto()
assert not p.pijl_on and p.pijl is None and p.games_on() == [] and p.pijl_screen() == {"id": ""}
print("ok  data, en daarna weg")

# When it goes off is a secret until just before.
rounds = []
for _ in range(500):
    p, _r = fresh()
    p.pijl = None
    p.pijl_start()
    rounds.append(p.pijl["boom"] - p.pijl["go"])
assert min(rounds) >= R.MIN_S and max(rounds) <= R.MAX_S and max(rounds) - min(rounds) > 12
p, rid = fresh()
boom = p.pijl["boom"]
for t in (0, 5, 10, 15, 21):
    clock[0] = p.pijl["go"] - 10 + t
    seen = json.dumps([p.screen(int(clock[0] * 1000)), p.guest(V[0]), p.admin(), p.pijl_screen()])
    assert str(int(boom * 1000)) not in seen and not any(v in seen for v in V), t
clock[0] = boom - 0.5
assert p.pijl_screen()["boom"] == int(boom * 1000)
print("ok  geheim")

# Points go up; stopping counts once, not before the launch, and too late is nothing.
assert [R.points(t) for t in (0, 10, 20, 99)] == [1, 35, 100, 100]
assert all(R.points(t / 10) <= R.points(t / 10 + .1) for t in range(250))
p, rid = fresh()
assert not p.pijl_stop(V[0], rid)["ok"]
clock[0] = p.pijl["go"] + 10
assert p.pijl_stop(V[0], rid) == {"ok": True, "pts": 35} and not p.pijl_stop(V[1], "ander")["ok"] and not p.pijl_stop("vreemd", rid)["ok"]
clock[0] += 1
assert p.pijl_stop(V[0], rid)["pts"] == 35 and not p.scores
clock[0] = p.pijl["boom"] + 0.1
assert p.pijl_stop(V[1], rid)["pts"] == R.points(12)            # a tap on its way
clock[0] += 0.2
assert p.pijl_stop(V[2], rid) == {"ok": False, "pts": 0}
p.pijl_tick(); p.pijl_tick()
assert {v: s["pts"] for v, s in p.scores.items()} == {V[0]: 35, V[1]: R.points(12)}
clock[0] = p.pijl["boom"] + R.BANG_S + 1
s = p.pijl_screen()
assert s["phase"] == "done" and s["won"][0][0] == "Gast 1" and s["lost"] == ["Gast 2"] and s["at"] == R.points(12)
assert p.admin()["pijl"]["best"] == ["Gast 1", R.points(12)]
clock[0] += R.SHOW_S
assert p.pijl_phase() == "" and p.pijl_start() == ""
print("ok  stoppen en punten")

# Everyone took their points: it doesn't fly on for nobody. Signing up works until the launch.
p, rid = fresh(1, boom=19.0)
p.pijl_join(V[3], "Laat", True)
clock[0] = p.pijl["go"] + 2
p.pijl_join(V[4], "Te laat", True)
assert len(p.pijl["players"]) == 2
p.pijl_stop(V[0], rid); p.pijl_stop(V[3], rid)
assert p.pijl["boom"] - clock[0] < 2
p.set_race(False); p.set_wod(True)
assert p.games_on() == ["wod"] and p.pijl is None
print("ok  iedereen gestopt")
