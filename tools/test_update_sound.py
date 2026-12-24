"""The desktop window's sound for an update: once a version, a switch that is remembered, and a player that works."""
import array
import pathlib
import subprocess
import sys
import tempfile
import wave

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "desktop"))
import sp_sound as S  # noqa: E402

folder = pathlib.Path(tempfile.mkdtemp())
rung = []
S.Bell._ring = lambda self: rung.append(self.rang)
b = S.Bell(folder)
assert b.on and not b.ready("") and b.ready("5.18.0") and not b.ready("5.18.0") and rung == ["5.18.0"]
b = S.Bell(folder)                                        # FeestDisplay started again
assert not b.ready("5.18.0") and b.ready("5.18.1")
b.switch(False)
assert not S.Bell(folder).on and not S.Bell(folder).ready("5.19.0") and len(rung) == 2
b = S.Bell(folder)
b.switch(True)
assert len(rung) == 3 and not b.ready("5.19.0")           # already told, while it was off
(folder / "update-sound.json").write_text("[1", "utf-8")
assert S.Bell(folder).on
print("ok  een keer per versie")

S.make(folder / "u.wav")
with wave.open(str(folder / "u.wav")) as w:
    d = array.array("h", w.readframes(w.getnframes()))
    assert w.getframerate() == S.RATE and 1.9 < len(d) / S.RATE < 2.3
peak = max(map(abs, d)) / 32767
assert 0.25 < peak < 0.95 and max(map(abs, d[-200:])) < 700, peak   # present, never clipped, no click at the end
print("ok  geluid")

# A Steam Deck: no afplay; pw-play is there but can't reach the sound server, paplay can.
calls = []
S.sys = type("sys", (), {"platform": "linux", "byteorder": sys.byteorder})
S.shutil = type("shutil", (), {"which": staticmethod(lambda n: n != "afplay")})
S.subprocess = type("subprocess", (), {"DEVNULL": subprocess.DEVNULL, "run": staticmethod(
    lambda cmd, **k: calls.append(cmd[0]) or type("R", (), {"returncode": int(cmd[0] == "pw-play")}))})
S.play(folder / "u.wav")
assert calls == ["pw-play", "paplay"], calls
print("ok  steam deck")
