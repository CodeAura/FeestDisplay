"""Emoji's from guests: only the six, not too many, and every screen gets each one once."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "hub"))
import sp_party as P  # noqa: E402

p = P.Party({})
t = 1000.0
assert p.emoji("a", [1], t) == {"ok": False, "wait": 0} and "emo" not in (p.screen(int(t * 1000)) or {})   # off until the host turns it on
p.cfg["emo_on"] = True
first = p.screen(int(t * 1000))["emo"]["n"]
assert p.emoji("a", [2, 0, 1], t) == {"ok": True, "wait": 0}
e = p.screen(int(t * 1000))["emo"]
assert [i for _, i in e["items"]] == [0, 0, 2] and e["n"] == first + 3 and e["items"][0][0] == first + 1
print("ok  sturen")
for bad in (None, "x", {"0": 5}, ["1"], [-4], [True], [1.5], [[1]], [0] * 6 + [5]):
    p.emoji("b", bad, t)
assert len(p.emo) == 3, p.emo
print("ok  alleen deze zes")
assert p.emoji("a", [999], t + 1)["wait"] == P.EMO_COOL_S and len(p.emo) == P.EMO_TAPS   # two were left
assert p.emoji("a", [1], t + 4)["wait"] == 7 and len(p.emo) == P.EMO_TAPS                # waiting: nothing gets through,
assert p.emoji("a", [1], t + 10.9)["wait"] > 0                                           # and tapping on doesn't make it longer
assert p.emoji("a", [1], t + 11) == {"ok": True, "wait": 0} and len(p.emo) == 1
print("ok  cooldown")
for k in range(30):
    p.emoji(f"v{k}", [5], t + 11)
assert len(p.emo) == P.EMO_ROOM
assert p.screen(int((t + 17) * 1000))["emo"]["items"] == []
print("ok  niet te veel")
