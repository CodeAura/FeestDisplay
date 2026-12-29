"""Tests for "Volgende ronde" (every game goes on by itself) and "Ik speel mee" (the Hub judges, nothing is given away).

    python3 tools/test_auto.py
"""
import datetime
import pathlib
import sys
import tempfile
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import demo_hub as D  # noqa: E402

H = D.H
P = H.sp_party
clock = [datetime.datetime(2026, 12, 23, 21, 0).timestamp()]
time.time = lambda: clock[0]     # an evening passes in a second


def party(**cfg):
    p = P.Party(dict(cfg))
    for v, n in (("g-aaaaaaaaaa", "Sanne"), ("g-bbbbbbbbbb", "Daan"), ("g-cccccccccc", "Noor")):
        p.names[v] = n
    return p


def run(p, seconds, busy=False):
    """Second by second, as the Hub does. The moments a round started."""
    out = []
    for _ in range(seconds):
        clock[0] += 1
        for v in ("g-aaaaaaaaaa", "g-bbbbbbbbbb", "g-cccccccccc"):
            p.guests_seen[v] = clock[0]
        if p.games_auto(busy):
            out.append(clock[0])
    return out


JOIN = {"rad": "rad_in", "wod": "wod_in", "tek": "tek_in", "race": "race_in", "pijl": "pijl_in"}
for g in ("rad", "nooit", "trivia", "wod", "tek", "race", "pijl"):
    clock[0] = datetime.datetime(2026, 12, 30 if g == "pijl" else 23, 21, 0).timestamp()
    p = party()
    getattr(p, "set_" + g)(True)
    if g in JOIN:
        getattr(p, JOIN[g]).update(p.names)
    p.set_auto(g, 0)
    assert not run(p, 400), g                                  # off: the host starts every round
    p.set_auto(g, -1)
    direct = run(p, 900)
    assert len(direct) >= 4, (g, len(direct))                  # right after the last one, again and again
    p.set_auto(g, 5)
    every = run(p, 1900)
    assert 5 <= len(every) <= 7 and all(b - a >= 299 for a, b in zip(every, every[1:])), (g, every)
    p.set_auto(g, -1)
    assert not run(p, 120, busy=True), g                       # not over a notice, a break or the end
    getattr(p, "set_" + g)(False)
    assert not run(p, 400) and not p.games_on(), g             # Stoppen: nothing starts anymore
    p.set_auto(g, 99)
    assert p.cfg[g + "_auto"] == 0
print("ok  zeven spellen: uit, meteen, elke 5 minuten, wachten en stoppen")

for g, r in (("quiz", "round"), ("year", "yround"), ("buzz", "buzz")):
    p, n = party(), []
    p.set_auto(g, -1)
    assert p.cfg[g + "_auto"] == 0                             # a round belongs to a song
    getattr(p, "set_" + g)(True)
    for mins, want in ((0, 6), (10, 2)):
        p.set_auto(g, mins)
        n = 0
        for k in range(6):                                     # six songs of three minutes
            p.on_song(f"{g}{mins}{k}", "Zomeravond", "De Voorbeelden", 1999)
            n += getattr(p, r) is not None
            clock[0] += 180
        assert n == want, (g, mins, n)
print("ok  muziekspellen: elk nummer, of om de zoveel minuten")

p = party()
p.set_pool("Feest", [{"id": f"t{i}", "uri": f"spotify:track:t{i}", "title": f"Nummer {i}", "artist": "X",
                      "art": "https://i.scdn.co/x" if i else "javascript:x"} for i in range(20)])
assert "art" not in p.pool[0] and p.pool[1]["art"]             # covers for the vote: only from the web
for mins, wait in ((-1, 40), (2, 140)):
    p.set_auto("bingo", mins)
    assert p.set_bingo(True) == ""
    first = p.bingo["id"]
    p.bingo["played"].update(t["id"] for t in p.pool)
    assert p.bingo_claim("g-aaaaaaaaaa", "Sanne")["ok"]
    assert len(p.bingo["show"]["row"]) == 4
    run(p, 5)
    assert p.bingo["id"] == first                              # the winner stays on the screens first
    run(p, wait)
    assert p.bingo["id"] != first and not p.bingo["winners"]
p.set_auto("bingo", 0)
p.bingo["played"].update(t["id"] for t in p.pool)
p.bingo_claim("g-aaaaaaaaaa", "Sanne")
first = p.bingo["id"]
run(p, 600)
assert p.bingo["id"] == first
print("ok  bingo: daarna vanzelf nieuwe kaarten")

p = party(host_plays=True)
p.set_buzz(True, "Zomeravond")
assert p.admin()["secret"]
clock[0] += P.BUZZ_AFTER_S + 1
assert p.buzzer("g-aaaaaaaaaa", "Sanne")["ok"] and p.guest("g-aaaaaaaaaa")["buzz"]["type"]
assert not p.buzz_answer("g-bbbbbbbbbb", "Zomeravond")["ok"]   # only who was first
assert not p.buzz_answer("g-aaaaaaaaaa", "Neonlicht")["ok"] and not p.buzz["who"]
assert p.buzzer("g-bbbbbbbbbb", "Daan")["ok"]
run(p, P.BUZZ_TYPE_S + 2)
assert not p.buzz["who"] and "g-bbbbbbbbbb" in p.buzz["out"]   # typed nothing in time
if p.buzz_live():
    assert p.buzzer("g-cccccccccc", "Noor")["ok"] and p.buzz_answer("g-cccccccccc", "zomeravond")["ok"]
    assert p.scores["g-cccccccccc"]["pts"] == P.BUZZ_POINTS and not p.admin()["secret"]
p.set_trivia(True)
assert p.admin()["trivia"]["right"] is None
clock[0] = p.trivia["until"] + 1
assert p.admin()["trivia"]["right"]
p.set_wod(True)
p.wod_in.add("g-aaaaaaaaaa")
run(p, 1)
assert p.wod_pick() == "" and p.wod_choose("g-aaaaaaaaaa", "dare")["ok"] and p.wod_choose("g-aaaaaaaaaa", "done")["ok"]
assert p.wod["done"]["ok"] and p.scores["g-aaaaaaaaaa"]["wod"] == P.WOD_POINTS
p.cfg["host_plays"] = False
p.set_buzz(True, "Zomeravond")
clock[0] += P.BUZZ_AFTER_S + 1
p.buzzer("g-aaaaaaaaaa", "Sanne")
run(p, 60)
assert p.buzz["who"] and not p.buzz_answer("g-aaaaaaaaaa", "Zomeravond")["ok"] and not p.admin()["secret"]   # the host judges, as before
print("ok  ik speel mee: de Hub kijkt na en verklapt niets")
