"""The sound when an update is ready, from FeestDisplay's own window. The same notes as "hostupdate" in web/sound.js, made
here as a small WAV file, so there is no file to ship. Played by what the system has: Windows itself, afplay on a Mac,
pw-play, paplay or aplay on Linux (a Steam Deck has the first two). Without any of those it stays quiet: the window says it."""
import array
import json
import math
import pathlib
import shutil
import subprocess
import sys
import threading
import wave

RATE = 22050
# (frequency, start, how long it rings, how loud)
NOTES = [(261.63, 0.0, 0.5, 0.26), (392.0, 0.13, 0.5, 0.26), (261.63, 0.26, 0.5, 0.26), (523.25, 0.39, 0.5, 0.26),
         (392.0, 0.56, 1.5, 0.19), (523.25, 0.572, 1.5, 0.19), (659.25, 0.584, 1.5, 0.19)]


def make(path: pathlib.Path) -> None:
    out = [0.0] * int(RATE * 2.1)
    for f, at, dur, vol in NOTES:
        first = int(at * RATE)
        for i in range(int(dur * RATE)):
            t = i / RATE
            fade = min(1, t / 0.012) * math.exp(-4.6 * t / dur) * min(1, (dur - t) / 0.02)
            out[first + i] += vol * fade * (   # soft keys: warm, with the octave under it and a hammer that is gone at once
                math.sin(2 * math.pi * f * t + 0.9 * math.exp(-9 * t) * math.sin(2 * math.pi * f * t)) + 0.4 * math.sin(math.pi * f * t))
    data = array.array("h", (int(max(-1, min(1, x * 1.1)) * 32767) for x in out))
    if sys.byteorder == "big":
        data.byteswap()
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data.tobytes())


def play(path: pathlib.Path, env=None) -> None:
    if sys.platform == "win32":
        import winsound
        winsound.PlaySound(str(path), winsound.SND_FILENAME | winsound.SND_NODEFAULT)
        return
    for cmd in (["afplay"], ["pw-play"], ["paplay"], ["aplay", "-q"]):
        if shutil.which(cmd[0]) and subprocess.run([*cmd, str(path)], env=env, timeout=20, stdout=subprocess.DEVNULL,
                                                   stderr=subprocess.DEVNULL).returncode == 0:
            return   # one that can't reach the sound server: on to the next


class Bell:
    """Once for each version on this computer, unless the host turned it off."""
    def __init__(self, folder: pathlib.Path, env=None):
        self.folder, self.env = folder, env
        self.file = folder / "update-sound.json"
        try:
            saved = json.loads(self.file.read_text("utf-8"))
        except (OSError, ValueError):
            saved = {}
        saved = saved if isinstance(saved, dict) else {}
        self.on, self.rang = saved.get("on") is not False, str(saved.get("rang", ""))

    def _save(self):
        try:
            self.file.write_text(json.dumps({"on": self.on, "rang": self.rang}), "utf-8")
        except OSError:
            pass

    def switch(self, on: bool) -> None:
        self.on = on
        self._save()
        if on:
            self._ring()   # so you hear what you turn on

    def ready(self, version: str) -> bool:
        """An update is ready: rings the first time. True when it did."""
        if not version or version == self.rang:
            return False
        self.rang = version
        self._save()
        if self.on:
            self._ring()
        return self.on

    def _ring(self):
        def run():
            try:
                path = self.folder / "update.wav"
                make(path)
                play(path, self.env)
            except Exception:   # no sound card, no player: the window still says it
                pass
        threading.Thread(target=run, daemon=True, name="update-sound").start()
