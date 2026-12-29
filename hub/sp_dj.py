"""FeestDisplay Hub: DJ Mode. What a DJ plays in VirtualDJ, for the screens.

It gives the Hub a "player" with the same fields as sp_spotify.Spotify.player. The Hub only reads: the DJ has the
music in hand, so nothing here plays, pauses or skips.

VirtualDJ: the Network Control plugin that comes with VirtualDJ (Pro licence) answers over the network:
    http://<address>/query?script=<VDJScript>    plain text, with "Authorization: Bearer <password>" when one is set
Without the plugin, and with the Hub on the DJ's computer, the Hub reads the last line of VirtualDJ's own tracklist
(History/tracklist.txt): that comes about 45 seconds into a song ("historyDelay" in VirtualDJ) and has no position.

Cover, album and year: Apple's public search (itunes.apple.com), by artist and title. Nothing else is sent.

For the DJ page: the key and tempo of every song in the DJ's library (VirtualDJ's database.xml, when VirtualDJ runs on
this computer). See sp_key.py for songs that are not in there.
"""
import hashlib
import json
import os
import pathlib
import platform
import re
import socket
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

import sp_juice
import sp_key

SOURCES = ("spotify", "virtualdj", "juicewrld")
NAMES = {"virtualdj": "VirtualDJ"}   # DJ Mode
SITES = {"juicewrld": "juicewrld.io"}   # the host plays it on this PC: the Hub follows, without a DJ
STALE_S = 20 * 60        # a song from a history (no position) is still "playing" this long after it was written
TIMEOUT = 3


class DJError(Exception):
    pass


def simple(title):
    """A title without what DJ files add: "One More Time (Extended Mix) [Clean]" -> "One More Time"."""
    s = re.sub(r"[\(\[][^\)\]]*\b(mix|edit|version|clean|dirty|explicit|remaster(ed)?|intro|outro|bpm)\b[^\)\]]*[\)\]]", "",
               title, flags=re.I)
    return re.sub(r"\s+", " ", s).strip(" -") or title


def _norm(s):
    return re.sub(r"[\W_]+", "", s.lower())


def split_name(text):
    """"Artist - Title" (a file name or a tracklist line) -> (artist, title)."""
    a, sep, t = text.partition(" - ")
    return (a.strip(), t.strip()) if sep else ("", text.strip())


# ---------- cover, album and year ----------
def itunes(term, n=8, **more):
    url = "https://itunes.apple.com/search?" + urllib.parse.urlencode(
        {"term": term, "entity": "song", "limit": n, "country": "NL", **more})
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "FeestDisplay"}), timeout=5) as r:
        return json.loads(r.read(2_000_000)).get("results") or []


def details(artist, title):
    """{art, album, year} of a song, empty when nothing fits. Only a result whose title and artist match counts:
    no cover is better than the wrong one. OSError when there is no internet."""
    want, who = _norm(simple(title)), _norm(re.split(r",|&| feat\.? | ft\.? | x ", artist, flags=re.I)[0])
    for r in itunes(f"{artist} {simple(title)}".strip()):
        name, by = _norm(simple(r.get("trackName", ""))), _norm(r.get("artistName", ""))
        if want and (name.startswith(want) or want.startswith(name)) and name and (not who or who in by or by in who):
            return {"art": r.get("artworkUrl100", "").replace("100x100", "600x600"), "album": r.get("collectionName", ""),
                    "year": int(y) if (y := (r.get("releaseDate") or "")[:4]).isdigit() else 0}
    return {}


def search(text):
    """Songs for a guest's request to the DJ, in the shape of sp_spotify.Spotify.search."""
    try:
        return [{"uri": f"itunes:{r['trackId']}", "title": r.get("trackName", ""), "artist": r.get("artistName", ""),
                 "art": r.get("artworkUrl100", "")} for r in itunes(text) if r.get("trackId")]
    except (OSError, ValueError):
        raise DJError("Zoeken lukt nu niet. Probeer het zo nog eens.")


# ---------- VirtualDJ ----------
def vdj_address(text):
    """"192.168.1.20", "192.168.1.20:8080" or a whole address -> "host[:port]"; "" when it is none."""
    s = re.sub(r"^https?://", "", str(text).strip(), flags=re.I).split("/")[0]
    return s if re.fullmatch(r"[A-Za-z0-9._-]{1,100}(:\d{1,5})?", s) else ""


class VirtualDJ:
    def __init__(self, address="", password=""):
        self.address, self.password = address, password
        self.via = ""
        self.lib, self.lib_sig, self.lib_at = None, None, 0.0   # the library: sp_key.library(), or None: not on this computer

    def ask(self, script):
        req = urllib.request.Request(f"http://{self.address or '127.0.0.1'}/query?script=" + urllib.parse.quote(script))
        if self.password:
            req.add_header("Authorization", "Bearer " + self.password)
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return r.read(4000).decode("utf-8", "replace").strip()

    def read(self):
        """{title, artist, playing, duration, progress} or None. duration 0: no position known."""
        try:
            title, artist = self.ask("deck master get_title"), self.ask("deck master get_artist")
            on = self.ask("deck master play").lower() in ("on", "yes", "true", "1")
            at, length = self._num("deck master get_time 'elapsed'"), self._num("deck master get_songlength")
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                raise DJError("VirtualDJ weigert het wachtwoord. Vul hetzelfde in als bij Network Control in VirtualDJ.")
            raise DJError(f"VirtualDJ gaf fout {e.code}. Klopt het adres?")
        except (OSError, ValueError):
            song = None if self.address else self.tracklist()   # no address: this computer
            if song is None:
                raise DJError("VirtualDJ antwoordt niet. Staat Network Control aan in VirtualDJ, en klopt het adres?")
            self.via = "tracklist"
            return song or None
        self.via = "network"
        if not title:
            return None
        if not artist:
            artist, title = split_name(title)
        try:
            key, bpm = sp_key.parse(self.ask("deck master get_key")), round(self._num("deck master get_bpm"))
        except (OSError, ValueError):
            key, bpm = None, 0
        return {"title": title, "artist": artist, "playing": on, "duration": int(length * 1000),
                "progress": max(0, int(at)), "key": key, "bpm": bpm}

    def _num(self, script):
        try:
            return float(self.ask(script))
        except ValueError:
            return 0.0

    @staticmethod
    def folders():
        home = pathlib.Path.home()
        if platform.system() == "Windows":
            return [pathlib.Path(os.environ.get("LOCALAPPDATA", home)) / "VirtualDJ", home / "Documents" / "VirtualDJ"]
        return [home / "Library" / "Application Support" / "VirtualDJ", home / "Documents" / "VirtualDJ"]

    def here(self):
        """Does VirtualDJ run on this computer? Then its library is here too."""
        host = self.address.split(":")[0]
        if not host:
            return True
        try:   # nothing is sent: the system only picks the address it would talk from
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect((host, 9))
                return s.getsockname()[0] == s.getpeername()[0]
        except OSError:
            return False

    def load(self):
        """Reads the library again when it changed, at most every 2 minutes and in the background (a big one takes a
        few seconds). shortcut: only the main database.xml; songs on a USB stick or second disk have their own."""
        if time.time() - self.lib_at < 120:
            return
        self.lib_at = time.time()
        threading.Thread(target=self._load, daemon=True, name="hub-vdj").start()

    def _load(self):
        files = [f for d in self.folders() if (f := d / "database.xml").is_file()] if self.here() else []
        if not files:
            return
        f = max(files, key=lambda x: x.stat().st_mtime)
        try:
            sig = (str(f), f.stat().st_mtime_ns)
            if sig != self.lib_sig:
                self.lib, self.lib_sig = sp_key.library(self.songs(f)), sig
        except (OSError, ET.ParseError):   # VirtualDJ was just writing: the next time
            pass

    @staticmethod
    def songs(path):
        """(artist, title, key, bpm) of every song in a database.xml. VirtualDJ writes a tempo as seconds per beat."""
        for _, e in ET.iterparse(path):
            if e.tag != "Song":
                continue
            tags, scan = e.find("Tags"), e.find("Scan")
            tag, sc = tags.attrib if tags is not None else {}, scan.attrib if scan is not None else {}
            artist, title = tag.get("Author", ""), tag.get("Title", "")
            if not title:
                artist, title = split_name(re.split(r"[\\/]", e.get("FilePath", ""))[-1].rsplit(".", 1)[0])
            try:
                bpm = float(sc.get("Bpm") or tag.get("Bpm") or 0)
            except ValueError:
                bpm = 0
            yield artist, title, sc.get("Key") or tag.get("Key"), round(60 / bpm if 0 < bpm < 5 else bpm, 1)
            e.clear()

    def tracklist(self):
        """The last song in VirtualDJ's own tracklist; {} when it is old, None when there is no tracklist here."""
        files = [f for d in self.folders() if (f := d / "History" / "tracklist.txt").is_file()]
        if not files:
            return None
        f = max(files, key=lambda x: x.stat().st_mtime)
        at = f.stat().st_mtime
        if time.time() - at > STALE_S:
            return {}
        with f.open("rb") as h:
            h.seek(max(0, f.stat().st_size - 4000))
            rows = [m.group(1) for line in h.read().decode("utf-8", "replace").splitlines()
                    if (m := re.match(r"\s*\d{1,2}:\d{2}(?::\d{2})?\s*:?\s*(\S.*)$", line))]
        if not rows:
            return {}
        artist, title = split_name(rows[-1])
        return {"title": title, "artist": artist, "playing": True, "duration": 0, "progress": 0}


# ---------- for the Hub ----------
class DJ:
    """The DJ's music, with the parts of sp_spotify.Spotify the Hub reads."""
    def __init__(self, cfg):
        self.cfg = cfg
        self.player, self.player_err, self.reader = None, "", None
        self.known = {}      # song id -> {art, album, year}
        self.nine_at = 0.0   # the last song from juicewrld.io: see the Hub's nine()
        self.retry = {}      # song id -> when to look again (no internet just now)
        self.online = sp_key.Online()
        self.setup()

    def setup(self):
        """After a change of source or address."""
        self.player, self.player_err = None, ""
        if self.cfg.get("source") not in SOURCES:   # rekordbox (5.0 test builds; gone): the dashboard asks again
            self.cfg["source"] = ""
        self.kind = self.cfg["source"]
        self.stop()
        self.reader = sp_juice.Juice() if self.kind in SITES else VirtualDJ(self.cfg.get("vdj_address", ""), self.cfg.get("vdj_password", ""))

    @property
    def on(self):
        return self.kind in NAMES

    @property
    def live(self):
        """The music comes from here, not from Spotify: DJ Mode or a site."""
        return self.on or self.kind in SITES

    @property
    def device(self):
        return NAMES.get(self.kind) or SITES.get(self.kind, "")

    def stop(self):
        if isinstance(self.reader, sp_juice.Juice):
            self.reader.stop()

    def refresh(self):
        reader = self.reader
        reader.load()
        try:
            t0 = time.time()
            song = reader.read()
            at = (t0 + time.time()) / 2
            err = ""
        except (DJError, sp_juice.JuiceError) as e:
            song, err = None, str(e)
        if reader is not self.reader:   # the host chose another source meanwhile
            return
        self.player_err = err
        if err and self.player and self.player.get("title") and time.time() - self.player["heard"] < 30:
            self.player = dict(self.player, at=time.time())   # a hiccup: the song stays
            return
        if not song:
            self.player = {"title": "", "artist": "", "playing": False, "device": self.device, "volume": None,
                           "at": time.time()}
            return
        site = self.kind in SITES   # there one title has many versions, each with its own length and lyrics
        sid = "dj-" + hashlib.sha1((f"{song['artist']}\n{song['title']}" + (f"\n{song['duration'] // 1000}" if site else "")).lower().encode()).hexdigest()[:16]
        if sid not in self.known and time.time() >= self.retry.get(sid, 0):
            try:
                if len(self.known) > 2000:
                    self.known.clear()
                self.known[sid] = reader.details(song) if site else details(song["artist"], song["title"])
            except (OSError, ValueError):
                self.retry[sid] = time.time() + 30
        more = self.known.get(sid) or {}
        self.player = {**song, "title": simple(song["title"]), "id": sid, "album": more.get("album", ""), "year": more.get("year", 0),
                       "art": more.get("art", ""), "lrc": more.get("lrc", ""), "device": self.device, "volume": None,
                       "progress_at": int(at * 1000), "at": time.time(), "heard": time.time(), "next": "", "upnext": [],
                       "playlist": ""}

    def key(self, artist, title):
        """For the DJ page: {key, cam, bpm, lib}. lib: True or False: in the DJ's library or not; None: no library here.
        "wait" while the key is being looked up."""
        lib = self.reader.lib
        hit = sp_key.in_library(lib, artist, title) if lib is not None else None
        out = {"lib": None if lib is None else hit is not None, "bpm": hit[1] if hit else 0}
        if hit and hit[0]:
            return {**out, **sp_key.show(hit[0])}
        found, net = self.online.get(artist, title)
        if net:
            out.update(sp_key.show(net[0]), est=True, bpm=out["bpm"] or net[1])
        return out if found else {**out, "wait": True}

    def now(self):
        """The song on the decks, with its key: VirtualDJ's own answer first (that knows a shifted key or tempo)."""
        p = self.player
        if not p or not p.get("title"):
            return None
        out = {k: p.get(k) for k in ("title", "artist", "art", "playing")}
        out.update(sp_key.show(p["key"]), bpm=p.get("bpm") or 0, lib=True) if p.get("key") else out.update(self.key(p["artist"], p["title"]))
        out["bpm"] = p.get("bpm") or out["bpm"]
        return out

    def admin(self):
        """For the dashboard; the password stays here."""
        return {"source": self.kind, "name": NAMES.get(self.kind, ""), "site": SITES.get(self.kind, ""),
                "player": self.player if self.live else None,
                "error": self.player_err if self.live else "", "via": self.reader.via if self.live else "", "pc": getattr(self.reader, "pc", ""),
                "dj": self.cfg.get("dj_name", ""), "address": self.cfg.get("vdj_address", ""), "has_password": bool(self.cfg.get("vdj_password"))}
