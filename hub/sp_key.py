"""FeestDisplay Hub: the musical key and tempo of a song, for the DJ page.

First the DJ's own library (VirtualDJ's, when it runs on this computer): what the DJ's software says is what the DJ mixes
by. A song that is not in there is looked up online: Deezer knows the recording's ISRC code by artist and title, and
ReccoBeats the key and tempo that go with that code. Both are open, without an account, and get nothing else. Those keys
are calculated by a computer, so the DJ page marks them as an estimate.
"""
import collections
import json
import re
import threading
import time
import urllib.parse
import urllib.request

NOTES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
MAJOR = ("C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B")
MINOR = ("Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm")


def parse(text):
    """"Am", "F# minor", "8A" (Camelot) or "1m" (Open Key) -> (note 0-11, minor), or None."""
    s = str(text or "").strip().replace("♯", "#").replace("♭", "b")
    if m := re.fullmatch(r"0?(\d{1,2})\s*([ABab])", s):
        n, minor = int(m[1]), m[2] in "Aa"
    elif m := re.fullmatch(r"0?(\d{1,2})\s*([dmDM])", s):
        n, minor = (int(m[1]) + 6) % 12 + 1 if 1 <= int(m[1]) <= 12 else 0, m[2] in "mM"
    elif m := re.fullmatch(r"([A-Ga-g])([#b]?)\s*(m|min|minor|maj|major)?", s):
        note = NOTES[m[1].upper()] + {"#": 1, "b": -1, "": 0}[m[2]]
        return note % 12, (m[3] or "").startswith("m") and not (m[3] or "").startswith("maj")
    else:
        return None
    return (((9 if minor else 0) + 7 * (n - 8)) % 12, minor) if 1 <= n <= 12 else None


def show(key):
    """(9, True) -> {"key": "Am", "cam": "8A"}; {} for None."""
    if key is None:
        return {}
    note, minor = key
    n = (7 * (note - (9 if minor else 0)) + 7) % 12 + 1
    return {"key": (MINOR if minor else MAJOR)[note], "cam": f"{n}{'A' if minor else 'B'}"}


def fits(a, b):
    """Do two keys mix well: the same, one step on the Camelot wheel, or the relative major/minor."""
    if not a or not b:
        return False
    (na, la), (nb, lb) = ((int(c[:-1]), c[-1]) for c in (a, b))
    return (na - nb) % 12 in (0, 1, 11) if la == lb else na == nb


# ---------- is it the same song? ----------
def _norm(s):
    return re.sub(r"[\W_]+", "", str(s).lower())


def title_key(title):
    """A title to compare with: without what DJ files and shops add ("(feat. ...)", "(Extended Mix)", "- Remastered 2011").
    A remix or a live version stays another song."""
    s = re.sub(r"[\(\[][^\)\]]*\b(mix|edit|version|clean|dirty|explicit|remaster(ed)?|intro|outro|bpm)\b[^\)\]]*[\)\]]", "", str(title), flags=re.I)
    s = re.sub(r"[\(\[]\s*(feat|ft|featuring|with|met)\b[^\)\]]*[\)\]]|\s(feat|ft)\.? .*$", "", s, flags=re.I)
    s = re.sub(r"\s-\s[^-]*\b(remaster(ed)?|radio edit|single version)\b.*$", "", s, flags=re.I)
    return _norm(s) or _norm(title)


def same_artist(a, b):
    """One of the names of a is in b, or the other way round. An unknown artist fits everything."""
    if not _norm(a) or not _norm(b):
        return True
    names = lambda s: [n for p in re.split(r",|&|;|/| feat\.? | ft\.? | x | vs\.? ", s, flags=re.I) if (n := _norm(p))]
    return any(n == m or (min(len(n), len(m)) > 3 and (n in m or m in n)) for n in names(a) for m in names(b))


def same_song(artist, title, artist2, title2):
    return title_key(title) == title_key(title2) and same_artist(artist, artist2)


def library(rows):
    """[(artist, title, key text, bpm)] -> {title key: [(artist, key, bpm)]}."""
    out = {}
    for artist, title, key, bpm in rows:
        if title:
            out.setdefault(title_key(title), []).append((artist or "", parse(key), round(bpm or 0)))
    return out


def in_library(lib, artist, title):
    """(key, bpm) of the song, or None when it is not in there. Of more versions: one with a key."""
    hits = [h for h in lib.get(title_key(title), ()) if same_artist(artist, h[0])]
    return next((h[1:] for h in hits if h[1]), hits[0][1:] if hits else None)


# ---------- online ----------
def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "FeestDisplay", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=6) as r:
        return json.loads(r.read(2_000_000))


def online(artist, title):
    """(key, bpm), or None when nobody knows the song. OSError or ValueError when it did not work just now."""
    clean = lambda s: re.sub(r'["\s]+', " ", re.sub(r"[\(\[].*?[\)\]]", "", s)).strip()
    who = re.split(r",|&| feat\.? | ft\.? ", artist, flags=re.I)[0]
    found = fetch("https://api.deezer.com/search/track?" + urllib.parse.urlencode(
        {"q": f'artist:"{clean(who)}" track:"{clean(title) or title}"', "limit": 10}))
    if found.get("error"):   # too many questions, for one: with status 200
        raise ValueError("deezer")
    codes = [t["isrc"] for t in found.get("data") or [] if t.get("isrc") and
             same_song(artist, title, (t.get("artist") or {}).get("name", ""), t.get("title", ""))]
    for isrc in list(dict.fromkeys(codes))[:3]:
        rows = fetch("https://api.reccobeats.com/v1/audio-features?" + urllib.parse.urlencode({"ids": isrc})).get("content") or []
        rows = [r for r in rows if isinstance(r.get("key"), int) and 0 <= r["key"] <= 11 and r.get("mode") in (0, 1)]
        if rows:   # the same recording on several albums: what most of them say
            key = collections.Counter((r["key"], r["mode"] == 0) for r in rows).most_common(1)[0][0]
            return key, round(next(r.get("tempo") or 0 for r in rows if (r["key"], r["mode"] == 0) == key))
    return None


class Online:
    """Looks songs up one after the other, in the background; remembers what it found."""
    RETRY_S = 60

    def __init__(self):
        self.known = {}      # (title key, artist) -> (key, bpm), or None: nobody knows it
        self.retry = {}      # ... -> when to try again
        self.todo = collections.deque()
        self.lock = threading.Lock()
        self.busy = False

    def get(self, artist, title):
        """(found?, (key, bpm) or None). Not found yet: it is looked up, so ask again later."""
        k = (title_key(title), _norm(artist))
        with self.lock:
            if k in self.known:
                return True, self.known[k]
            if time.time() >= self.retry.get(k, 0):
                self.retry[k] = time.time() + self.RETRY_S
                self.todo.append((k, artist, title))
                if not self.busy:
                    self.busy = True
                    threading.Thread(target=self._run, daemon=True, name="hub-keys").start()
        return False, None

    def _run(self):
        while True:
            with self.lock:
                if not self.todo:
                    self.busy = False
                    return
                k, artist, title = self.todo.popleft()
            try:
                hit = online(artist, title)
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                continue   # no internet or too busy: the next question after RETRY_S tries again
            with self.lock:
                if len(self.known) > 2000:
                    self.known.clear()
                self.known[k] = hit
