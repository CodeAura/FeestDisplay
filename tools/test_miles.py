"""Tests for the milestones ("Al 50 nummers gedraaid", hub/sp_party.py).

    python3 tools/test_miles.py
"""
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "hub"))
import sp_party as P  # noqa: E402

clock = [1_800_000_000.0]
time.time = lambda: clock[0]


def run(p, secs, photos=0, free=True, guests=0):
    """Second by second: every milestone that was shown."""
    seen = []
    for _ in range(secs):
        clock[0] += 1
        for i in range(guests):
            p.guests_seen[f"g{i}"] = clock[0]
        was = p.mile and p.mile["id"]
        p.miles_tick(photos, free)
        if p.mile and p.mile["id"] != was:
            seen.append((p.mile["kind"], p.mile["n"]))
    return seen


p = P.Party({})
assert not run(p, 200, photos=60, guests=0)        # the album was there already
p.songs = 24
assert not run(p, 60, 60)
p.songs = 25
p.artists = {"A": 20, "B": 5}
assert not run(p, 10, 60) and run(p, 30, 60) == [("songs", 25)]
m = p.screen(int(clock[0] * 1000))["mile"]
assert m["kind"] == "songs" and m["n"] == 25 and m["small"] == "Van 2 artiesten"
run(p, 100, 60)
assert "mile" not in (p.screen(int(clock[0] * 1000)) or {})
assert not run(p, 600, 60)                         # once
p.songs, p.msg_count = 50, 25                      # two together: one after the other
got = run(p, 200, 60)
assert len(got) == 1 and len(got + run(p, 200, 60)) == 2
assert not run(p, 300, 60, free=False, guests=12)  # a game, a notice, a break: it waits
assert run(p, 30, 60, guests=12) == [("guests", 10)]
run(p, 60, 60)
assert not run(p, 900, 60, guests=12)              # guests who come and go don't make it a new one
p.songs = 100
assert not run(p, 1300, 60, free=False) and not run(p, 60, 60)   # too long ago
p.new_party()
assert not run(p, 600, 60)
p.songs = 25
assert run(p, 60, 60) == [("songs", 25)]           # a new party counts again
p.cfg["miles_on"] = False
p.songs = 50
assert not run(p, 600, 60) and "mile" not in (p.screen(int(clock[0] * 1000)) or {})
p.cfg["miles_on"] = True
assert not run(p, 600, 60) and run(p, 60, 100) == [("photos", 100)]
print("ok  mijlpalen: een keer, een voor een, wachten, nieuw feest en uit")
