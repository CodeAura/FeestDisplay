"""Tests for Tekenen en raden: turns, the ink, guessing, points and what who gets to see.

    python3 tools/test_tek.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / "hub"))
import sp_party as P  # noqa: E402

clock = [1000.0]
P.time.time = lambda: clock[0]
A, B, C = "voter-aaaa", "voter-bbbb", "voter-cccc"


def fresh(join=(A, B, C)):
    p = P.Party({})
    p.set_tek(True)
    for v, n in ((A, "Lisa"), (B, "Daan"), (C, "Noor")):
        p.guests_seen[v] = clock[0]
        p.names[v] = n
        if v in join:
            assert p.tek_join(v, n, True)["ok"]
    return p


# The words: none is taken for another one, and typing it always counts.
W = P.TEK_WORDS
assert len(W) == len(set(W)) > 150 and all(w == w.strip() and w for w in W)
assert all(P._tek_match(w, w) == 1 for w in W)
assert [(a, b) for a in W for b in W if a != b and P._tek_match(a, b) == 1] == []
for g, w in (("Een pinguin!", "pinguïn"), ("zee meermin", "zeemeermin"), ("de olivant", "olifant")):
    assert P._tek_match(g, w) == 1, g
assert P._tek_match("sneeuw", "sneeuwpop") < 1 and P._tek_match("", "aap") == 0
print("ok  woorden")

# One game at a time, and only who signed up gets to draw.
p = fresh(join=())
p.set_wod(True)
assert p.games_on() == ["wod"]
p.set_tek(True)
assert p.games_on() == ["tek"] and "niemand" in p.tek_pick()
p = fresh()
turns = []
for _ in range(6):
    assert p.tek_pick() == ""
    turns.append(p.tek["voter"])
assert all(turns.count(v) == 2 for v in (A, B, C)) and all(a != b for a, b in zip(turns, turns[1:]))
print("ok  beurten")

# Choosing: only the one picked, one of three. The word stays secret for everyone else.
p = fresh()
p.tek_pick()
me = p.tek["voter"]
other, third = [v for v in (A, B, C) if v != me]
assert len(p.guest(me)["tek"]["options"]) == 3 and p.guest(other)["tek"]["options"] is None
assert not p.tek_choose(other, 0)["ok"] and not p.tek_choose(me, 7)["ok"] and not p.tek_choose(me, True)["ok"]
assert p.tek_choose(me, 1)["ok"] and not p.tek_choose(me, 0)["ok"]
word = p.tek["word"]
now = int(clock[0] * 1000)
for seen in (p.guest(other)["tek"], p.screen(now)["tek"], p.admin()["tek"]):
    assert word not in json.dumps(seen, ensure_ascii=False)
assert p.guest(me)["tek"]["word"] == word and set(p.screen(now)["tek"]["hint"]) <= {"_", " "}
print("ok  woord blijft geheim")

# The ink: in order, a repeat after a lost answer is skipped, nonsense is refused, coordinates stay on the paper.
i = p.tek["id"]
assert p.tek_ink(me, i, 0, [["s", 1, 2, 10, 20, 30, 40], ["p", 5000, -5]]) == {"ok": True, "n": 2}
assert p.tek["ink"][1] == ["p", 1000, 0]
assert p.tek_ink(me, i, 0, [["s", 1, 2, 10, 20, 30, 40], ["p", 5000, -5], ["u"]]) == {"ok": True, "n": 3}
assert p.tek_ink(me, i, 9, [["c"]]) == {"ok": False, "n": 3}
for bad in ([["s", 99, 0, 1, 1]], [["s", 0, 0]], [["p", 1]], [["p", "a", 1]], [["p", 1.5, 2]], [["p", True, 2]], [["x"]], [[]], ["c"], [{}], [["c", 1]]):
    assert p.tek_ink(me, i, 3, bad) == {"ok": False, "full": False, "n": 3}, bad
assert p.tek_ink(me, i, 3, "c")["ok"] is False and p.tek_ink(me, i, None, [])["ok"] is False
assert p.tek_ink(other, i, 3, [["c"]]).get("over") and p.tek_ink(me, "zz", 3, [["c"]]).get("over")
r = p.tek_ink(me, i, 3, [["s", 0, 0, *([5] * P.TEK_INK_MAX)]])
assert r == {"ok": False, "full": True, "n": 3}
assert p.tek_ink_from(i, 2) == {"id": i, "n": 3, "ink": [["u"]]} and p.tek_ink_from("zz", 0)["n"] == 0
# The phone, the screen and the Hub have the same pens.
import re  # noqa: E402
root = pathlib.Path(__file__).resolve().parents[1]
pens = [re.search(r'\["#1b1f1c", "#d93a32"[^\]]*\]', (root / f).read_text("utf-8"))[0] for f in ("hub/guest.html", "web/hub.js")]
assert pens[0] == pens[1] and len(json.loads(pens[0])) == P.TEK_COLORS == len(set(json.loads(pens[0])))
order = json.loads(re.search(r"const ORDER = (\[[^\]]*\])", (root / "hub/guest.html").read_text("utf-8"))[1])
assert sorted(order) == list(range(P.TEK_COLORS))
print("ok  tekening")

# Guessing: faster is more, never who draws, everyone has it: over at once.
assert not p.tek_guess(me, "", word)["ok"]
assert "niet" in p.tek_guess(other, "", "xyz")["msg"]
clock[0] += 8
assert p.tek_guess(other, "", word.upper())["ok"] and p.tek_phase() == "draw"
assert p.tek_guess(other, "", word)["msg"] == "Je had hem al goed."
clock[0] += 60
assert p.screen(int(clock[0] * 1000))["tek"]["hint"][0] == word[0]          # the first letter in the last 30 s
for v in (me, other, third):   # still here, so the turn waits for the last one
    p.guests_seen[v] = clock[0]
assert p.tek_guess(third, "", word)["ok"] and p.tek_phase() == "done"
s = {v: p.scores[v]["tek"] for v in (me, other, third)}
assert s[other] == 92 and s[third] == 36 and s[me] == 50, s
scr = p.screen(int(clock[0] * 1000))["tek"]
assert scr["word"] == word and scr["n"] == 2 and p.guest(other)["tek"]["word"] == word
assert p.tek_ink(me, i, 3, [["c"]]).get("over")
clock[0] += P.TEK_SHOW_S + 1
assert p.tek_phase() == "" and "tek" not in (p.screen(int(clock[0] * 1000)) or {})
print("ok  raden en punten")

# Time up without anyone, not chosen in time, the host stops it, and by itself every so many minutes.
p = fresh()
p.tek_pick(); p.tek_choose(p.tek["voter"], 0)
clock[0] += P.TEK_DRAW_S + 1
assert p.screen(int(clock[0] * 1000))["tek"]["phase"] == "done" and not p.scores
p = fresh()
p.tek_pick()
clock[0] += P.TEK_CHOOSE_S + 1
assert p.tek_phase() == "" and p.screen(int(clock[0] * 1000)) is None
p = fresh()
p.tek_pick(); p.tek_choose(p.tek["voter"], 0)
assert p.tek_stop() and p.tek_phase() == "" and not p.tek_stop()
p = fresh()
p.set_auto("tek", 2)
assert p.games_auto() is False
clock[0] += 121
for v in (A, B, C):
    p.guests_seen[v] = clock[0]
assert p.games_auto(busy=True) is False and p.games_auto() is True and p.tek_phase() == "choose"
print("ok  tijd, stoppen en automatisch")
