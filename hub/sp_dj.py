"""FeestDisplay Hub: DJ Mode. What a DJ plays in VirtualDJ or rekordbox, for the screens.

Both give the Hub a "player" with the same fields as sp_spotify.Spotify.player. The Hub only reads: the DJ has the
music in hand, so nothing here plays, pauses or skips.

VirtualDJ: the Network Control plugin that comes with VirtualDJ (Pro licence) answers over the network:
    http://<address>/query?script=<VDJScript>    plain text, with "Authorization: Bearer <password>" when one is set
Without the plugin, and with the Hub on the DJ's computer, the Hub reads the last line of VirtualDJ's own tracklist
(History/tracklist.txt): that comes about 45 seconds into a song ("historyDelay" in VirtualDJ) and has no position.

rekordbox 6 and 7: there is no official way to ask what plays. rekordbox writes a song into its history about a minute
after it starts, in its own database (master.db, SQLCipher 4). The Hub has to run on the DJ's computer (Windows or
macOS) and reads a copy in memory; it never writes to the database. The database key is the same for every
installation and is documented by the pyrekordbox project (https://github.com/dylanljones/pyrekordbox).

Cover, album and year: Apple's public search (itunes.apple.com), by artist and title. Nothing else is sent.

For the DJ page: the key and tempo of every song in the DJ's library (rekordbox's database, or VirtualDJ's database.xml
when VirtualDJ runs on this computer). See sp_key.py for songs that are not in there.
"""
import ctypes
import ctypes.util
import datetime
import hashlib
import json
import os
import pathlib
import platform
import re
import socket
import sqlite3
import struct
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

import sp_key

SOURCES = ("spotify", "virtualdj", "rekordbox")
NAMES = {"virtualdj": "VirtualDJ", "rekordbox": "rekordbox"}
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
def itunes(term, n=8):
    url = "https://itunes.apple.com/search?" + urllib.parse.urlencode(
        {"term": term, "entity": "song", "limit": n, "country": "NL"})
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


# ---------- rekordbox ----------
RB_KEY = b"402fd482c38817c35ffa8ffb8c7d93143b749e7d315df7a81732a1ff43608497"
PAGE, RESERVE = 4096, 80     # SQLCipher 4: each page ends with a 16-byte IV and a 64-byte HMAC


def aes_cbc():
    """decrypt(key) -> f(iv, data): AES-256-CBC without padding, from the system's own library (Python has no AES)."""
    if platform.system() == "Darwin":
        cc = ctypes.CDLL(ctypes.util.find_library("System")).CCCrypt
        cc.argtypes = [ctypes.c_uint32] * 3 + [ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p, ctypes.c_char_p,
                                               ctypes.c_size_t, ctypes.c_char_p, ctypes.c_size_t,
                                               ctypes.POINTER(ctypes.c_size_t)]

        def make(key):
            def run(iv, data):
                out, n = ctypes.create_string_buffer(len(data)), ctypes.c_size_t()
                if cc(1, 0, 0, key, 32, iv, data, len(data), out, len(data), ctypes.byref(n)):   # decrypt, AES, CBC
                    raise DJError("Ontsleutelen van de rekordbox-database mislukte.")
                return out.raw
            return run
        return make
    if platform.system() == "Windows":
        b = ctypes.WinDLL("bcrypt")
        ptr = ctypes.c_void_p

        def check(status):
            if status:
                raise DJError("Ontsleutelen van de rekordbox-database mislukte.")

        b.BCryptOpenAlgorithmProvider.argtypes = [ctypes.POINTER(ptr), ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_ulong]
        b.BCryptSetProperty.argtypes = [ptr, ctypes.c_wchar_p, ctypes.c_wchar_p, ctypes.c_ulong, ctypes.c_ulong]
        b.BCryptGenerateSymmetricKey.argtypes = [ptr, ctypes.POINTER(ptr), ptr, ctypes.c_ulong, ctypes.c_char_p,
                                                 ctypes.c_ulong, ctypes.c_ulong]
        b.BCryptDecrypt.argtypes = [ptr, ctypes.c_char_p, ctypes.c_ulong, ptr, ctypes.c_char_p, ctypes.c_ulong,
                                    ctypes.c_char_p, ctypes.c_ulong, ctypes.POINTER(ctypes.c_ulong), ctypes.c_ulong]

        def make(key):
            alg, handle = ptr(), ptr()
            check(b.BCryptOpenAlgorithmProvider(ctypes.byref(alg), "AES", None, 0))
            mode = "ChainingModeCBC"
            check(b.BCryptSetProperty(alg, "ChainingMode", mode, (len(mode) + 1) * 2, 0))
            check(b.BCryptGenerateSymmetricKey(alg, ctypes.byref(handle), None, 0, key, len(key), 0))

            def run(iv, data):
                out, n = ctypes.create_string_buffer(len(data)), ctypes.c_ulong()
                vec = ctypes.create_string_buffer(iv, 16)   # changed by the call: a copy
                check(b.BCryptDecrypt(handle, data, len(data), None, vec, 16, out, len(data), ctypes.byref(n), 0))
                return out.raw
            return run
        return make
    raise DJError("rekordbox lezen kan alleen op de Windows-pc of Mac waar rekordbox op draait.")


class Rekordbox:
    # shortcut: the whole library is decrypted in memory each time it changes (about 0.1 s per 50 MB). With very big
    # libraries, keep the decrypted pages and redo only those that came in with the write-ahead log.
    SQL = ("SELECT c.Title, a.Name, h.created_at, c.Length FROM djmdSongHistory h JOIN djmdContent c ON c.ID = h.ContentID "
           "LEFT JOIN djmdArtist a ON a.ID = c.ArtistID ORDER BY h.created_at DESC LIMIT 1")
    LIBRARY = ("SELECT a.Name, c.Title, k.ScaleName, c.BPM / 100.0 FROM djmdContent c "
               "LEFT JOIN djmdArtist a ON a.ID = c.ArtistID LEFT JOIN djmdKey k ON k.ID = c.KeyID")

    def __init__(self, path=None, key=RB_KEY):
        self.path, self.key = path, key
        self.sig, self.last, self.salt, self.decrypt = None, None, b"", None
        self.lib = None      # the library: sp_key.library(), or None: not read (yet)
        self.via = "history"

    @staticmethod
    def find():
        base = pathlib.Path(os.environ.get("APPDATA", "")) if platform.system() == "Windows" else pathlib.Path.home() / "Library"
        f = base / "Pioneer" / "rekordbox" / "master.db"
        return f if f.is_file() else None

    def _page(self, raw, no):
        start = 16 if no == 1 else 0   # the first page starts with the salt, in the place of SQLite's own header
        end = PAGE - RESERVE
        plain = self.decrypt(raw[end:end + 16], raw[start:end])
        return (b"SQLite format 3\0" if no == 1 else b"") + plain + raw[end:]

    def plain(self, path):
        """The database, decrypted, with what is still in its write-ahead log."""
        raw = path.read_bytes()
        try:
            wal = path.with_name(path.name + "-wal").read_bytes()
        except OSError:
            wal = b""
        if len(raw) < PAGE:
            raise DJError("De rekordbox-database is leeg.")
        if raw[:16] != self.salt:
            key = hashlib.pbkdf2_hmac("sha512", self.key, raw[:16], 256000, 32)
            self.decrypt, self.salt = aes_cbc()(key), raw[:16]
        pages = [self._page(raw[i:i + PAGE], i // PAGE + 1) for i in range(0, len(raw) - PAGE + 1, PAGE)]
        if pages[0][16:18] != b"\x10\x00" or pages[0][21:24] != b"\x40\x20\x20":   # page size 4096, SQLite's fixed bytes
            raise DJError("Deze versie van rekordbox kan de Hub niet lezen.")
        # The log: frames of a 24-byte header and a page. Only whole transactions count (the last frame of each has
        # the database's size), and only frames of this round (the salts in the log's header).
        waiting = {}
        for i in range(32, len(wal) - PAGE - 23, PAGE + 24):
            no, size = struct.unpack(">II", wal[i:i + 8])
            if wal[i + 8:i + 16] != wal[16:24] or not no:
                break
            waiting[no] = wal[i + 24:i + 24 + PAGE]
            if size:
                for n, page in waiting.items():
                    while len(pages) < n:
                        pages.append(bytes(PAGE))
                    pages[n - 1] = self._page(page, n)
                waiting = {}
        first = bytearray(pages[0])
        first[18:20] = b"\x01\x01"                              # no write-ahead log any more: it is all in here
        first[28:32] = struct.pack(">I", len(pages))
        first[92:96] = first[24:28]                             # so SQLite believes the size above
        pages[0] = bytes(first)
        return b"".join(pages)

    def load(self):
        pass   # read() keeps the library up to date

    def _rows(self, db):
        """The last song played; and the library, which the screens can do without."""
        try:
            self.lib = sp_key.library(db.execute(self.LIBRARY))
        except sqlite3.Error:
            pass
        return db.execute(self.SQL).fetchone()

    def query(self, data):
        db = sqlite3.connect(":memory:")
        try:
            if hasattr(db, "deserialize"):   # Python 3.11
                db.deserialize(data)
                return self._rows(db)
            with tempfile.TemporaryDirectory() as d:   # older: a copy on disk, gone right after
                f = pathlib.Path(d) / "h.db"
                f.write_bytes(data)
                copy = sqlite3.connect(f)
                try:
                    return self._rows(copy)
                finally:
                    copy.close()
        finally:
            db.close()

    def read(self):
        path = self.path or self.find()
        if not path:
            raise DJError("Geen rekordbox gevonden op deze computer. Zet de Hub aan op de pc of Mac van de DJ.")
        wal = path.with_name(path.name + "-wal")
        try:
            sig = [(f.stat().st_mtime_ns, f.stat().st_size) if f.exists() else 0 for f in (path, wal)]
            if sig != self.sig:
                self.last, self.sig = self.query(self.plain(path)), sig
        except OSError:
            raise DJError("De Hub mag de rekordbox-database niet lezen.")
        except sqlite3.Error:
            if self.last is None:   # rekordbox was just writing: the next try reads it whole
                raise DJError("De rekordbox-database is nu even niet te lezen. De Hub probeert het opnieuw.")
        if not self.last or not self.last[0]:
            return None
        title, artist, made, _ = self.last
        try:   # "2026-12-14 20:31:07.123 +00:00"
            at = datetime.datetime.strptime(str(made)[:19].replace("T", " "), "%Y-%m-%d %H:%M:%S").replace(tzinfo=datetime.timezone.utc)
        except ValueError:
            return None
        if time.time() - at.timestamp() > STALE_S:
            return None
        if not artist:
            artist, title = split_name(title)
        return {"title": title, "artist": artist, "playing": True, "duration": 0, "progress": 0}


# ---------- for the Hub ----------
class DJ:
    """The DJ's music, with the parts of sp_spotify.Spotify the Hub reads."""
    def __init__(self, cfg):
        self.cfg = cfg
        self.player, self.player_err = None, ""
        self.known = {}      # song id -> {art, album, year}
        self.retry = {}      # song id -> when to look again (no internet just now)
        self.online = sp_key.Online()
        self.setup()

    def setup(self):
        """After a change of source or address."""
        self.player, self.player_err = None, ""
        self.kind = self.cfg.get("source", "")
        self.reader = Rekordbox() if self.kind == "rekordbox" else VirtualDJ(self.cfg.get("vdj_address", ""),
                                                                           self.cfg.get("vdj_password", ""))

    @property
    def on(self):
        return self.kind in NAMES

    def refresh(self):
        reader = self.reader
        reader.load()
        try:
            t0 = time.time()
            song = reader.read()
            at = (t0 + time.time()) / 2
            err = ""
        except DJError as e:
            song, err = None, str(e)
        if reader is not self.reader:   # the host chose another source meanwhile
            return
        self.player_err = err
        if err and self.player and self.player.get("title") and time.time() - self.player["heard"] < 30:
            self.player = dict(self.player, at=time.time())   # a hiccup: the song stays
            return
        if not song:
            self.player = {"title": "", "artist": "", "playing": False, "device": NAMES.get(self.kind, ""), "volume": None,
                           "at": time.time()}
            return
        sid = "dj-" + hashlib.sha1(f"{song['artist']}\n{song['title']}".lower().encode()).hexdigest()[:16]
        if sid not in self.known and time.time() >= self.retry.get(sid, 0):
            try:
                if len(self.known) > 2000:
                    self.known.clear()
                self.known[sid] = details(song["artist"], song["title"])
            except (OSError, ValueError):
                self.retry[sid] = time.time() + 30
        more = self.known.get(sid) or {}
        self.player = {**song, "title": simple(song["title"]), "id": sid, "album": more.get("album", ""), "year": more.get("year", 0),
                       "art": more.get("art", ""), "device": NAMES.get(self.kind, ""), "volume": None,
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
        return {"source": self.kind, "name": NAMES.get(self.kind, ""), "player": self.player if self.on else None,
                "error": self.player_err if self.on else "", "via": self.reader.via if self.on else "",
                "dj": self.cfg.get("dj_name", ""), "address": self.cfg.get("vdj_address", ""), "has_password": bool(self.cfg.get("vdj_password"))}
