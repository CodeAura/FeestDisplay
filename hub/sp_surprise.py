"""Verrassing: a name, a line, a photo and a song, set ready by the host and played on every screen at once.

Nobody sees it beforehand: it is only in the dashboard (behind the PIN), the photo stays out of the album, and the screens
get nothing until it starts. It starts when the host presses, or by itself at a time; then it waits for a game, a notice or
a pause to be over. The song goes into Spotify's queue once the screens are covered, and starts as the name lands.
"""
import re
import threading
import time

import sp_spotify

NAME_MAX, TEXT_MAX = 40, 140
KINDS = ("jarig", "liefde", "geslaagd", "baby", "nieuw", "afscheid", "feest", "eigen")   # what it is about: web/glas.js, ONDERWERP
OWN = {"ding": ("ballon", "hart", "ster", "hoed", "sleutel", "vliegtuig", "zon", "geen"), "kleur": ("feest", "goud", "roze", "blauw", "groen", "oranje", "wit"),
       "lied": ("feest", "jarig", "bruid", "slaag", "wieg", "vaarwel", "geen")}   # "eigen": what the host picks; the first is the default
LEAD_S = 4.0      # from the start to the first picture: every screen has asked the Hub by then, and has the photo
SONG_S = 4.6      # after that, the name lands (web/glas.js, Reveal.verrassing): the song starts with it
LENGTH_S = 22.0   # the show itself
LATE_S = 1800     # a set time that passed longer ago (the Hub was off, or it stayed too busy): not any more
AHEAD_MAX = 6     # songs in the queue before ours: more, and it just waits its turn


def line(s, n):
    return " ".join(str(s or "").split())[:n]


def next_time(hhmm, now):
    """The next time it is hh:mm, or 0 when that isn't a time."""
    m = re.fullmatch(r"([01]?\d|2[0-3]):([0-5]\d)", str(hhmm or "").strip())
    if not m:
        return 0
    t = time.localtime(now)
    at = time.mktime((t.tm_year, t.tm_mon, t.tm_mday, int(m[1]), int(m[2]), 0, 0, 0, -1))
    if at <= now:   # tomorrow, also when the clock changes tonight
        at = time.mktime((t.tm_year, t.tm_mon, t.tm_mday + 1, int(m[1]), int(m[2]), 0, 0, 0, -1))
    return at


class Surprise:
    def __init__(self, hub):
        self.hub, self.now, self.gen, self.err = hub, None, 0, ""

    @property
    def c(self):
        """What is set ready; {} for nothing."""
        c = self.hub.cfg.get("surprise")
        return c if isinstance(c, dict) else {}

    def ready(self):
        return bool(self.c.get("name"))

    def active(self):
        return bool(self.now and self.hub.now_ms() < self.now["at"] + LENGTH_S * 1000)

    # ---------- the dashboard ----------
    def admin_state(self):
        c, h = self.c, self.hub
        photo = c.get("photo", "")
        return {"name": c.get("name", ""), "text": c.get("text", ""), "kind": c.get("kind", "jarig"), "own": c.get("own"),
                "photo": photo if photo and (h.photo_dir / (photo + ".jpg")).is_file() else "",   # a restored back-up has no photo
                "song": c.get("song"), "when": c.get("when", 0), "played": c.get("played", 0),
                "running": self.active(), "started": bool(self.now and h.now_ms() >= self.now["at"]), "err": self.err, "can_song": h.acct()}

    def admin(self, b):
        """The dashboard's answer: (status, body). Not under the Hub's lock: searching a song is a network call."""
        h = self.hub
        if "q" in b:
            q = line(b["q"], 80)
            if not h.acct():
                return 400, {"error": "Een nummer kiezen kan alleen als de muziek van Spotify komt."}
            return 200, {"songs": h.spotify.search(q, 6) if q else []}
        with h.lock:
            if b.get("stop"):
                self.stop()
            elif b.get("clear"):
                self.clear()
            elif b.get("play"):
                why = self.play()
                if why:
                    return 400, {"error": why}
            else:
                why = self.save(b)
                if why:
                    return 400, {"error": why}
            return 200, {"surprise": self.admin_state()}

    def save(self, b):
        """Only what is sent changes. Returns what is wrong, or ""."""
        h, c, old = self.hub, dict(self.c), self.c.get("photo", "")
        if self.active():
            return "De verrassing speelt nu. Wacht tot hij klaar is."
        if "name" in b:
            c["name"] = line(b["name"], NAME_MAX)
        if "text" in b:
            c["text"] = line(b["text"], TEXT_MAX)
        if b.get("kind") in KINDS:
            c["kind"] = b["kind"]
        if isinstance(b.get("own"), dict):   # a surprise of their own: two lines, what flies, the colours and the tune
            o = b["own"]
            c["own"] = {"zin": line(o.get("zin"), NAME_MAX), "kop": line(o.get("kop"), NAME_MAX),
                        **{k: o[k] if isinstance(o.get(k), str) and o[k] in v else v[0] for k, v in OWN.items()}}
        if not c.get("name"):
            return "Vul in voor wie de verrassing is."
        if "song" in b:
            s = b["song"]
            if s and not (isinstance(s, dict) and re.fullmatch(r"spotify:track:[A-Za-z0-9]{1,40}", str(s.get("uri", "")))):
                return "Dat nummer kan niet. Kies er een uit de lijst."
            c["song"] = {"uri": s["uri"], "title": line(s.get("title"), 120), "artist": line(s.get("artist"), 120),
                         "art": s["art"] if str(s.get("art", "")).startswith("https://") else ""} if s else None
        if "time" in b:
            c["when"] = next_time(b["time"], time.time()) if b["time"] else 0
            if b["time"] and not c["when"]:
                return "Vul een tijd in zoals 22:30."
        if "photo" in b:
            c["photo"] = ""
            if b["photo"]:
                c["photo"] = h.save_photo(str(b["photo"]))
                if not c["photo"]:
                    return "Die foto lukte niet. Probeer een andere."
        h.cfg["surprise"], self.err = c, ""
        h._save()
        if old and old != c.get("photo", ""):
            h.delete_photo(old)
        return ""

    def clear(self):
        self.stop()
        old = self.c.get("photo", "")
        self.hub.cfg["surprise"], self.err = {}, ""
        self.hub._save()
        if old:
            self.hub.delete_photo(old)

    # ---------- the show ----------
    def play(self):
        """Start it on every screen. Returns why not, or ""."""
        h, c = self.hub, self.c
        if not self.ready():
            return "Zet eerst een verrassing klaar."
        if self.active():
            return "De verrassing speelt al."
        if not h.screens_on():
            return "Er staat geen scherm aan. Open FeestDisplay eerst op een scherm."
        self.gen += 1
        at, st = h.now_ms() + int(LEAD_S * 1000), self.admin_state()
        self.now = {"at": at, "name": st["name"], "text": st["text"], "kind": st["kind"], "own": st["own"], "photo": st["photo"],
                    "song": bool(st["song"] and h.acct())}
        self.err = ""
        c["when"], c["played"] = 0, time.time()
        h._save()
        pl = h.spotify.player or {}
        if h.cfg.get("duck_on", True) and h.acct() and pl.get("playing"):   # softer while the tension builds, back as the name lands
            h._duck(0.3, LEAD_S + SONG_S)
        if self.now["song"]:
            threading.Thread(target=self._song, args=(self.gen, at / 1000, st["song"]["uri"]), daemon=True, name="hub-surprise").start()
        return ""

    def stop(self):
        self.gen += 1
        self.now = None

    def tick(self, busy):
        """Every second, under the Hub's lock: the time the host set. busy: a game, a notice, a pause or the end is on."""
        c, t = self.c, time.time()
        if not c.get("when") or t < c["when"]:
            return
        if t - c["when"] > LATE_S:
            c["when"] = 0
            self.err = "De tijd ging voorbij terwijl er iets anders op het scherm stond of geen scherm aan was. De verrassing staat nog klaar."
            self.hub._save()
        elif not busy and self.hub.screens_on():
            self.play()

    def screen(self):
        """For the screens, from the moment it starts until it is over; None the rest of the time."""
        return {**self.now, "length": LENGTH_S} if self.active() else None

    def _until(self, gen, at):
        """Wait until then; False when it was stopped."""
        while gen == self.gen:
            left = at - self.hub.now_ms() / 1000
            if left <= 0:
                return True
            time.sleep(min(left, 0.1))
        return False

    def _song(self, gen, at, uri):
        """The song starts as the name lands. Requests that were waiting before it go back into the queue."""
        sp = self.hub.spotify
        try:
            if not self._until(gen, at + 0.6):   # the screens are dark: "Hierna" can't give it away
                return
            sp.queue(uri)
            time.sleep(0.6)
            ahead = sp.queue_ahead(uri)
            if ahead is None or len(ahead) > AHEAD_MAX:
                self.err = "Het nummer staat in de wachtrij: er stonden nog andere nummers voor."
                return
            if not self._until(gen, at + SONG_S - 0.35 * (len(ahead) + 1)):
                return
            for i in range(len(ahead) + 1):
                if i:
                    time.sleep(0.35)
                sp.control("next")
            for u in ahead:
                sp.queue(u)
        except sp_spotify.SpotifyError as e:
            self.err = "Het nummer lukte niet: " + str(e)
