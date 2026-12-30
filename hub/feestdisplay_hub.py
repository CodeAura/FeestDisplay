"""FeestDisplay Hub: the admin dashboard for every FeestDisplay screen on your network.

    python hub/feestdisplay_hub.py                 # dashboard on http://<this-computer>:8770/
    python hub/feestdisplay_hub.py --data DIR --port 8770

The desktop app starts it by itself; a Raspberry Pi runs it as a service (see pi/). No packages needed.

How screens find it
  * Android TV and other apps send "SPOTIPARTY_HUB?" as a UDP broadcast to port 8771; the hub answers
    "SPOTIPARTY_HUB <http-port> <name>" and the screen polls http://<hub>:<port>/api/screen.
  * A browser can't broadcast: the web screen tries http://127.0.0.1:8770 (a hub on the same computer)
    or the address in its settings / the ?hub= URL option.

Screens only read (GET /api/screen, every 2 s). Everything that changes something is under /api/admin/
and needs the dashboard PIN, which is printed at start and shown in the desktop app.
"""
import argparse
import base64
import datetime
import functools
import html
import http.server
import ipaddress
import json
import math
import os
import pathlib
import platform
import random
import re
import secrets
import socket
import sys
import threading
import time
import traceback
import urllib.parse
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import sp_dj  # noqa: E402
import sp_juice  # noqa: E402
import sp_key  # noqa: E402
import sp_spotify  # noqa: E402
import sp_surprise  # noqa: E402
import sp_party  # noqa: E402
import sp_pijl  # noqa: E402
import sp_race  # noqa: E402
import sp_lights  # noqa: E402
import sp_notice  # noqa: E402
import sp_hosts  # noqa: E402
import sp_rules  # noqa: E402

PORT = 8770
DISCOVERY_PORT = 8771
HERE = pathlib.Path(__file__).resolve().parent
ONLINE_S = 8            # a screen that polled in the last 8 s is online
GONE_S = 60             # longer away: out of the dashboard by itself; its name and settings are kept for when it comes back
PAUSE_PILL_S = 15 * 60  # the screens show "Party Break om 21:30" only in the last 15 minutes before it
PAUSE_SET_S = 15        # before that, once set (or the time changed): "Party Break ingesteld om 21:30" this long
AFTER_BREAK_S = 15      # "we gaan weer verder" stays this long after a break
SCREEN_KINDS = {"web", "tv", "pi", "ha"}
MEDIA_CMDS = {"play", "pause", "next", "previous", "volume_up", "volume_down"}
CMD_TTL_S = 20          # a command a screen hasn't picked up in 20 s is dropped (the moment has passed)
FADE_S, FADE_STEPS = 20, 10   # "Rustig afronden" and the big pause: the music fades out over 20 s, then pauses
SUGGEST_H = 6           # the end time stays a suggestion in the dashboard for 6 hours (or until you answer it)


def is_spotify_link(s: str) -> bool:
    """Only a Spotify address goes on the screens, so the Jam code can't send guests anywhere else."""
    try:
        u = urllib.parse.urlsplit(s)
    except ValueError:
        return False
    h = (u.hostname or "").lower()
    return (u.scheme == "https" and len(s) <= 300
            and (h in ("spotify.link", "open.spotify.com", "spotify.app.link")
                 or h.endswith(".spotify.link") or h.endswith(".spotify.com")))


def jam_valid(url: str):
    """Does this link still work? False only when Spotify sends it to its bare front page (an unknown or expired
    spotify.link); True for anything else, and None when we can't tell (offline). Not "leads to /socialsession/":
    a new Jam's link can be sent elsewhere first, and refusing a link that works is worse than keeping a dead one.
    shortcut: a Jam that was stopped keeps its address, so that one still counts as valid (Spotify can't be asked)."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (FeestDisplay Hub)"})
        with urllib.request.urlopen(req, timeout=8) as r:
            final = urllib.parse.urlsplit(r.geturl())
    except Exception:  # noqa: BLE001
        return None
    return not (final.netloc == "open.spotify.com" and final.path in ("", "/") and not final.query)


def default_data_dir() -> pathlib.Path:
    if platform.system() == "Windows":
        base = pathlib.Path(os.environ.get("LOCALAPPDATA", pathlib.Path.home()))
    elif platform.system() == "Darwin":
        base = pathlib.Path.home() / "Library" / "Application Support"
    else:
        base = pathlib.Path(os.environ.get("XDG_DATA_HOME", pathlib.Path.home() / ".local" / "share"))
    # Until 4.6 the app was called SpotiParty: settings from then stay where they are.
    old, new = base / "SpotiParty", base / "FeestDisplay"
    return old if old.exists() and not new.exists() else new


# The names a screen gives itself when nobody named it: the dashboard offers a real name for these in one click.
def web_level(v):
    """The screen code's level from its "web-4"; older or unknown is 0."""
    try:
        return int(str(v).split("-")[1]) if str(v).startswith("web-") else 0
    except (IndexError, ValueError):
        return 0


GENERIC_SCREEN_NAMES = {"PC", "Raspberry Pi", "Home Assistant", "Android TV", "Scherm", ""}


def lan_addresses():
    """This computer's address on the home network (best guess), for the dashboard link."""
    out = []
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))   # no packet is sent; it only picks the outgoing interface
            out.append(s.getsockname()[0])
    except OSError:
        pass
    return [a for a in out if not a.startswith("127.")] or ["127.0.0.1"]


def wifi_qr(w) -> str:
    """The text a phone camera turns into "Join network" (the de-facto WIFI: format)."""
    esc = lambda s: "".join("\\" + c if c in '\\;,:"' else c for c in s)  # noqa: E731
    sec = w.get("security", "WPA")
    out = f"WIFI:T:{'nopass' if sec == 'nopass' else sec};S:{esc(w.get('ssid', ''))};"
    if sec != "nopass":
        out += f"P:{esc(w.get('password', ''))};"
    if w.get("hidden"):
        out += "H:true;"
    return out + ";"


DECORS = ("auto", "sint", "kerst", "oudnieuw", "koningsdag", "carnaval", "halloween", "verjaardag", "off")


def holiday(d):
    """The decoration "auto" picks for date d (the Hub's own date), or "" for none: carnival (Saturday to Tuesday
    before Ash Wednesday), Sinterklaas (1 to 5 December), King's Day and the evening before, Halloween (24 to 31 October), Christmas (19 to 27
    December) and New Year (28 December to 2 January). A birthday is never automatic."""
    y = d.year
    # Easter (Gregorian, anonymous algorithm): carnival is 50 to 47 days before it.
    a, b, c = y % 19, y // 100, y % 100
    h = (19 * a + b - b // 4 - (b - (8 * b + 13) // 25) // 3 + 15) % 30
    l = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * l) // 451
    easter = datetime.date(y, (h + l - 7 * m + 114) // 31, (h + l - 7 * m + 114) % 31 + 1)
    if 47 <= (easter - d).days <= 50:
        return "carnaval"
    king = datetime.date(y, 4, 27)
    if king.weekday() == 6:   # on a Sunday, King's Day moves to Saturday
        king = datetime.date(y, 4, 26)
    if 0 <= (king - d).days <= 1:
        return "koningsdag"
    if d.month == 10 and d.day >= 24:
        return "halloween"
    if d.month == 12 and d.day <= 5:
        return "sint"
    if d.month == 12 and 19 <= d.day <= 27:
        return "kerst"
    if (d.month == 12 and d.day >= 28) or (d.month == 1 and d.day <= 2):
        return "oudnieuw"
    return ""


class Hub:
    def __init__(self, data_dir: pathlib.Path, web_dir: pathlib.Path, port: int = PORT, static_dir=HERE,
                 setup_pin: bool = False, setup_remote: bool = False):
        # On the very first start there is no PIN yet: the dashboard asks you to choose one (and type it twice).
        # setup_pin (a server, a Raspberry Pi): any device on the network may choose it, as there is no screen on
        # the Hub itself. Otherwise (the desktop app) only this computer may: someone else on the Wi-Fi can't get in
        # first with a PIN of their own.
        # setup_remote (a Raspberry Pi): the first PIN from any device too, but an older Pi made up its PIN itself, so
        # that one still counts as not chosen (the dashboard asks once for your own).
        self.setup_pin = setup_pin
        self.setup_remote = setup_remote
        self.data_dir = pathlib.Path(data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.web_dir = pathlib.Path(web_dir)
        self.static_dir = pathlib.Path(static_dir)
        self.port = port
        self.file = self.data_dir / "hub.json"
        self.lock = threading.RLock()
        self.cfg = self._load()
        # The account's music: the Hub's own Spotify login controls whatever device the account plays on.
        self.spotify = sp_spotify.Spotify(self.cfg, self._save_locked, port)
        self.dj = sp_dj.DJ(self.cfg)   # DJ Mode: the music comes from VirtualDJ instead
        self.extra, self.extra_run = {}, {}   # other sources for some of the screens: kind -> what follows it (see _extra_sync), and its turn
        self.admin_seen = 0.0   # the dashboard was open then: keep "now playing" fresh
        # Skip votes and the "Raad het nummer" quiz, played from the guests' phones (/gast).
        self.party = sp_party.Party(self.cfg)
        self.party.can_vote = lambda: not self.dj.live and self.spotify.linked()
        self.party.album_n = lambda: len(self.album)   # the dashboard shows how many photos the slideshow has
        self.party.album_days = self.album_days         # and which days, for the slideshow's day
        # The party lights, through Home Assistant (optional).
        self.lights = sp_lights.Lights(self.cfg, self._save_locked)
        self.guest_hits = {}    # ("ip", ip) or ("v", voter) -> [count, window start]: a phone can't flood the hub
        self.found = {}         # search text -> (when, songs): the same search doesn't ask Spotify again for 10 minutes
        self.found_uris = {}    # uri -> song, from those searches: a guest can only ask for a song the Hub found
        self.searched_at = 0    # when a search last went to Spotify
        # The photo album: photos guests send with a message, kept in <data>/fotos until the host deletes them.
        self.photo_dir = self.data_dir / "fotos"
        try:
            self.album = json.loads((self.photo_dir / "album.json").read_text("utf-8"))
        except (OSError, ValueError):
            self.album = []     # newest first: [{id, voter, name, text, at}]; voter never leaves the hub
        # The key in the slideshow's QR code: whoever scans it sees (and downloads) the whole album.
        if not self.cfg.get("album_key"):
            self.cfg["album_key"] = secrets.token_urlsafe(12)
            self._save()
        # The key in the DJ page's link: the DJ sees the guests' requests and answers them, without the Hub's PIN.
        if not self.cfg.get("dj_key"):
            self.cfg["dj_key"] = secrets.token_urlsafe(12)
            self._save()
        # The key in Home Assistant's rest_command: it can start things on the screens (HA_DO), without the Hub's PIN.
        if not self.cfg.get("ha_key"):
            self.cfg["ha_key"] = secrets.token_urlsafe(18)
            self._save()
        # The Jam link: kept in hub.json while it works, and gone when it stops working or another Spotify account
        # plays (a Jam belongs to one account). A link saved before the account was noted belongs to the active one.
        act = self.spotify.active()
        self.jam, self.jam_note = self.cfg.get("jam", ""), ""
        self.jam_acct = self.cfg.get("jam_acct") or (act["key"] if act and self.jam else None)
        self.screens = {}       # id -> {name, kind, ip, seen, song}
        self.notice = None      # {id, text, style, until (ms or 0 = until removed), targets}
        self.brk = None         # {id, title, minutes, until (ms), targets}
        # Afsluiten or the big pause (Feest gepauzeerd): {id, kind "end" or "pause", ...}. See end_start().
        self.end = None
        self.end_dismissed = ""  # the end time the host said "Later" to: not suggested again tonight
        self.held = False       # the last song Spotify reported was paused (it may report none after a while)
        self.ready_update = ""   # on a PC or Mac: the version FeestDisplay's window has ready (desktop/feestdisplay_app.py)
        self._latest_tag, self._latest_at = "", 0.0   # the newest release on GitHub (servers: "Nu bijwerken")
        self.ident = {}         # screen id -> until (ms)
        # The music a little softer for a moment (a notice, a bingo, the winner, midnight): see _duck().
        self.duck_lock, self.duck_key, self.duck_gen, self.duck_orig = threading.Lock(), "", 0, None
        self.ny_demo = 0.0     # the host's preview of the countdown: its midnight (0: none)
        self.ny_ride = False   # the music goes down slowly towards midnight: see _midnight_music()
        self.last_vol = None   # Spotify's volume when it last told one: see _sound_vol()
        self.sound_test = None  # "Geluid testen" in the dashboard: {id, at}, the screens ring once
        self.wifi_big = 0       # the guest wifi large on the screens: until when, in ms (0 = off)
        self.welcome_at = 0     # the welcome show: when the host, the first song or the time last started it, in ms
        self.welcome_base = time.time()   # "every so many minutes" counts from here when it hasn't played yet
        self.welcome_due = False
        self.sur = sp_surprise.Surprise(self)   # Verrassing: set ready by the host, nobody else sees it
        self.loop_err = None    # the last error in the every-second loop: {at, text}, for the status light          # the first song or a Party Break asked for it: it plays once no game is on
        self.queue = {}         # screen id -> [{id, cmd, at}]: media commands waiting for that screen's next poll
        self.fails = {}         # ip -> [count, blocked_until]
        self.lockouts = {}      # ip -> how often it was locked out: each time twice as long
        self.httpd = None
        self.udp = None

    # ---------- state ----------
    def _load(self):
        try:
            cfg = json.loads(self.file.read_text("utf-8"))
        except (OSError, ValueError):
            cfg = {}
        if "pin" not in cfg:
            cfg["pin"] = ""            # no PIN until you choose one in the dashboard (POST /api/setup)
            cfg["pin_chosen"] = True   # ... and then it is your own
        # Older Hubs made up a PIN themselves: pin_chosen is missing, so the dashboard asks once for a PIN of your own.
        # A server (setup_pin) never did: since 2.9.0 you chose its first PIN in the dashboard, so that one is yours.
        if self.setup_pin and cfg.get("pin") and "pin_chosen" not in cfg:
            cfg["pin_chosen"] = True
        cfg.setdefault("name", platform.node().split(".")[0] or "FeestDisplay")
        cfg.setdefault("wifi", {"ssid": "", "password": "", "security": "WPA", "hidden": False, "show": False})
        cfg.setdefault("names", {})
        self.file.parent.mkdir(parents=True, exist_ok=True)
        self.file.write_text(json.dumps(cfg, indent=2), "utf-8")
        return cfg

    def _save_locked(self):
        with self.lock:
            self._save()

    @property
    def src(self):
        """Where the music comes from: the DJ's software (DJ Mode), juicewrld.io or the Spotify account."""
        return self.dj if self.dj.live else self.spotify

    def acct(self):
        """Can the Hub control the music? Only on a Spotify account: in DJ Mode the DJ does."""
        return not self.dj.live and self.spotify.linked()

    def jam_now(self):
        """The Jam for screens and guests. It shows the queue, so not during the quiz; a DJ has no Jam."""
        return "" if self.party.quiz_on or self.dj.live else self.jam

    def juice_in(self, pc, body):
        """A Windows PC that is a screen of this Hub, with what juicewrld.io plays there. Taken straight away while that is
        the source the host chose. Answers whether to go on sending."""
        if not re.fullmatch(r"[0-9a-f]{32}", pc):
            return 400, {"error": "pc"}
        with self.lock:
            dj = self.dj if self.dj.kind == "juicewrld" else self.extra.get("juicewrld")
            want = dj is not None
            if want and "song" in body:
                dj.reader.feed(pc, sp_party._clean(body.get("name", ""), 40) or "een Windows-pc", body["song"])
        return 200, {"want": want}

    # ---------- another source for one screen ----------
    # The source the host chose is for the whole party: games, votes, requests, the breaks and the lights go with it. A
    # screen can be set to another one (cfg src_screens: screen id -> kind) and then shows that music, with its look.
    def _main_kind(self):
        return self.dj.kind or "spotify"

    def own_kind(self, sid):
        """The other source this screen is set to, or "" when it goes with the party."""
        k = self.cfg.get("src_screens", {}).get(sid, "")
        return k if k in sp_dj.SOURCES and k != self._main_kind() else ""

    def _extra_sync(self, fresh=False):
        """Under the lock: follow exactly the other sources that screens need now. fresh: the settings changed."""
        t = time.time()
        want = {k for sid, s in self.screens.items() if t - s["seen"] < 600 and (k := self.own_kind(sid))}
        for k in [k for k in self.extra if fresh or k not in want]:
            old = self.extra.pop(k)
            self.extra_run.pop(k, None)
            if old is not self.spotify:
                old.stop()
        for k in want - set(self.extra):
            self.extra[k] = src = self.spotify if k == "spotify" else sp_dj.DJ(dict(self.cfg, source=k))
            self.extra_run[k] = run = object()
            threading.Thread(target=self._extra_loop, args=(k, src, run), daemon=True, name="hub-source-" + k).start()

    def _extra_loop(self, kind, src, run):
        """One source of its own thread: a DJ computer that doesn't answer never holds up the party's music."""
        last_queue = 0.0
        while self.httpd and self.extra_run.get(kind) is run:
            try:
                if kind == "spotify":
                    if src.linked():
                        queue = time.time() - last_queue >= 20
                        src.refresh(with_queue=queue)
                        last_queue = time.time() if queue else last_queue
                else:
                    src.refresh()
            except Exception as e:   # noqa: BLE001  as in _spotify_loop: note it, and try again
                src.player_err = str(e)[:160]
            time.sleep(1 if kind in sp_dj.SITES else 4)

    # What belongs to the song of the party, not to the music on a screen with its own source.
    SONG_THINGS = ("votes", "req_now", "quiz", "year", "buzz", "next", "bingo")

    def _own_music(self, sid):
        """For a screen with its own source: the fields of screen_poll that are different there; {} for the others."""
        kind = self.own_kind(sid)
        if not kind:
            return {}
        src = self.extra.get(kind)
        dj = src if kind != "spotify" else None
        p = src.player if src else None
        party = self.party.screen(self.now_ms())
        if party:
            party = {k: v for k, v in party.items() if k not in self.SONG_THINGS} or None
        halted = bool(p and p.get("title") and not p.get("playing")) and kind not in sp_dj.NAMES
        return {"music": self.music(p), "spotify": kind != "spotify" or self.spotify.linked(), "site": sp_dj.SITES.get(kind, ""),
                "dj": {"app": sp_dj.NAMES[kind], "name": self.cfg.get("dj_name", "")} if kind in sp_dj.NAMES else None,
                "jam": self.jam if kind == "spotify" else "", "nine": self.nine(dj) if dj else False,
                "party": party, "album": self.slideshow(halted)}

    def _set_src_screens(self, want, every=False):
        """The host's choice per screen: {screen id: kind, or "" to go with the party}. A screen that isn't named keeps its own;
        every: all of them go with the party."""
        own = {} if every else dict(self.cfg.get("src_screens", {}))
        for sid, k in want.items():
            if sid in self.screens and k in sp_dj.SOURCES:
                own[sid] = k
            elif not k:
                own.pop(sid, None)
        self.cfg["src_screens"] = own

    def set_source(self, b):
        """"Waar komt de muziek vandaan?": chosen before the party, changeable any time. Returns what is wrong, or ""."""
        kind = b.get("source")
        if kind not in sp_dj.SOURCES:
            return "Kies Spotify, VirtualDJ of juicewrld.io."
        address = sp_dj.vdj_address(b.get("address", ""))
        if str(b.get("address", "")).strip() and not address:
            return "Dat is geen geldig adres. Bijvoorbeeld 192.168.1.20:8080."
        per = b.get("screens") if isinstance(b.get("screens"), dict) else {}
        with self.lock:
            changed = kind != self.cfg.get("source")
            self.cfg["source"] = kind
            was = dict(self.cfg.get("src_screens", {}))
            self._set_src_screens(per, bool(b.get("every")))
            if "dj" in b:
                self.cfg["dj_name"] = sp_party._clean(b["dj"], 40)
            if kind == "virtualdj" or "virtualdj" in per.values():
                changed = changed or address != self.cfg.get("vdj_address", "") or b.get("password") is not None
                self.cfg["vdj_address"] = address
                if b.get("password") is not None:   # not sent: the stored one stays
                    self.cfg["vdj_password"] = str(b["password"])[:200]
            self._save()
            again = changed or was == self.cfg["src_screens"]   # only a screen got another source: the party's music just goes on
            if again:
                self.dj.setup()
                self.held = False
            self._extra_sync(fresh=True)
            if again and self.dj.live:   # these work through Spotify's queue and buttons (skip votes: only when you switch them on again)
                self.cfg["vote_on"] = False
                self.party.set_next(False)
                if not self.dj.on:   # a site has no queue and no DJ either
                    self.cfg["req_on"] = False
                self._save()
        self.src.refresh()
        return ""

    def _account(self, cmd):
        """A play/pause for the break, on the account, in the background (never under the lock)."""
        def run():
            try:
                self.spotify.control(cmd)
            except sp_spotify.SpotifyError as e:
                self.spotify.player_err = "Pauze: " + str(e)
        threading.Thread(target=run, daemon=True, name="hub-spotify").start()

    def _jam_check(self):
        """Another account plays than the one the Jam link was set with: that Jam is not this music. Take it away."""
        act = self.spotify.active()
        key = act["key"] if act else None
        with self.lock:
            if self.jam and key != self.jam_acct:
                self._set_jam("", None, "Er speelt nu een ander Spotify-account. De oude Jam-link is weggehaald: start een "
                                        "nieuwe Jam en plak die link hier.")

    def _set_jam(self, jam, acct, note=""):
        """Under the lock. A working link is saved, so it survives a restart; an empty one is removed from hub.json."""
        self.jam, self.jam_acct, self.jam_note = jam, acct, note
        self.cfg["jam"], self.cfg["jam_acct"] = jam, acct
        self._save()

    def _jam_test(self):
        url = self.jam
        if url and jam_valid(url) is False:
            with self.lock:
                if self.jam == url:
                    self._set_jam("", None, "De Jam-link werkt niet meer (de Jam is gestopt of verlopen). Start een nieuwe Jam "
                                            "en plak die link hier.")

    def _spotify_loop(self):
        # While the dashboard is open, a break runs or a screen is on: what the account plays, every 4 s
        # (the queue every 20 s), so every screen shows the song of the account the music comes from.
        last_queue = 0.0
        last_jam_test = 0   # right after a start too: a saved link may have stopped working while the Hub was off
        state = {"last_queue": last_queue, "last_jam_test": last_jam_test}
        while self.httpd:
            # Never stop: one bad answer from Spotify (a broken connection, half a reply) or a bug in a game used to
            # end this loop for good, and then nothing was fetched any more until a restart: no song on the screens,
            # no Hierna, "volgende" seemed to do nothing. Now the error is noted (the status light shows it) and the
            # next second it simply tries again.
            try:
                last_queue, last_jam_test = state["last_queue"], state["last_jam_test"]
                self._jam_check()
                t = time.time()
                if self.jam and t - last_jam_test > 600:   # every 10 minutes: does the Jam link still work?
                    last_jam_test = t
                    threading.Thread(target=self._jam_test, daemon=True, name="hub-jam").start()
                screens_on = any(t - s["seen"] < ONLINE_S for s in list(self.screens.values()))
                with self.lock:
                    self._extra_sync()
                busy = t - self.admin_seen < 90 or bool(self.brk) or bool(self.end) or screens_on
                p = self.src.player
                if busy and (self.dj.live or self.spotify.linked()) and (not p or t - p["at"] >= (1 if self.dj.kind in sp_dj.SITES else 4)):
                    queue = t - last_queue >= 20
                    if self.dj.live:
                        self.dj.refresh()
                    else:
                        self.spotify.refresh(with_queue=queue)
                    if queue:
                        last_queue = t
                    p = self.src.player
                    if p and p.get("id"):
                        with self.lock:
                            self.party.on_song(p["id"], p.get("title", ""), p.get("artist", ""), p.get("year", 0))
                            if self.dj.on:
                                self.party.request_played(self._same(p))
                # "Stem het volgende nummer": the winner goes into the queue shortly before this song ends.
                p = self.src.player
                if p and p.get("id") and p.get("duration"):
                    pos = p.get("progress", 0) + ((time.time() * 1000 - p.get("progress_at", 0)) if p.get("playing") else 0)
                    with self.lock:
                        won = self.party.next_due((p["duration"] - pos) / 1000)
                        if won and self.end and self.end.get("phase") == "vote":
                            self.end["last_id"] = won["id"]   # the guests chose the last song: no new vote after it
                            self.party.next_on, self.party.next = False, None
                    if won:
                        self._queue(won)
                self._end_tick()
                self._ha_events()
                with self.lock:
                    self.party.sample()
                    # Rad, Ik heb nog nooit, PubQuiz, Waarheid of durven, "Automatisch": not over a notice, a break or the end.
                    n = self.notice
                    busy = bool(n and (not n.get("until") or self.now_ms() < n["until"])) or \
                        bool(self.brk and not self.brk.get("resumed")) or bool(self.end) or self.sur.active()
                    # A Party Break planned for later: the games go on until a few minutes before it.
                    e, played = self.end, self.src.player
                    later = bool(e and e.get("kind") == "pause" and e.get("phase") == "soon" and e["until"] - time.time() > 240)
                    full = busy if not later else bool(n and (not n.get("until") or self.now_ms() < n["until"])) or \
                        bool(self.brk and not self.brk.get("resumed")) or self.sur.active()
                    stil = self._countdown()   # nothing comes through the countdown by itself: no game, house rule or welcome show
                    busy = busy or stil
                    self.party.games_auto(full or stil)
                    self.party.miles_tick(len(self.album), not full and bool(played and played.get("title") and played.get("playing"))
                                          and not self.cfg.get("clean") and not self._near_midnight())
                    self._midnight_music()
                    if self.rockets_on() and not full and not self.cfg.get("clean"):
                        self.party.ready_tell()
                    if self.cfg.get("pilot_on"):
                        if e and e.get("phase") == "thanks":   # the party is over
                            self.party.pilot_set(False, tell=False)
                            self._save()
                        self.party.pilot_tick(full or stil or self._near_midnight(), bool(played and played.get("title") and played.get("playing")), self.party.can_vote())
                    self._rules_tick(busy)
                    # The welcome show by itself: asked for (first song, after a Party Break), or every so many minutes
                    # (per 10) for the guests who came later. Only with music on, and never during a game, a notice,
                    # a pause or the end: then it waits until all of that is over.
                    every, pl, pa = int(self.cfg.get("welcome_every", 0) or 0), self.src.player, self.party
                    due = self.welcome_due or (every and time.time() - max(self.welcome_at / 1000, self.welcome_base) >= every * 60)
                    game = (pa.quiz_on or pa.year_on or pa.buzz_on or pa.nooit_on or pa.trivia_on or pa.wod_on or pa.rad_on or pa.tek_on or pa.race_on or pa.pijl_on
                            or pa.bingo or (self.party.screen(self.now_ms()) or {}).get("winner")) if due or self.sur.c.get("when") else True
                    self.sur.tick(busy or bool(game))   # at the time the host set
                    busy = busy or self.sur.active()
                    # Without a screen on nobody would see it: then it waits for the first one.
                    seen = self.screens_on()
                    if due and not busy and not game and seen and pl and pl.get("playing"):
                        self.welcome_at, self.welcome_due = self.now_ms(), False
                        self.cfg["welcome_day"] = time.strftime("%Y-%m-%d")
                        self._save()

                state["last_queue"], state["last_jam_test"] = last_queue, last_jam_test
            except Exception as e:   # noqa: BLE001 - this loop must keep running
                self.loop_err = {"at": time.time(), "text": f"{type(e).__name__}: {e}"[:200]}
                traceback.print_exc()
            time.sleep(1)

    def screens_on(self):
        return any(time.time() - s["seen"] < ONLINE_S for s in self.screens.values())

    def _show_rule(self, rule):
        """A house rule as a notice on every screen, for 20 seconds."""
        self.notice = {"id": secrets.token_hex(4), "text": rule["text"], "style": "info", "secs": 20, "label": "Huisregel",
                       "icon": sp_rules.icon(rule), "until": self.now_ms() + 20000, "targets": [], "at": time.time()}

    def _rules_tick(self, busy):
        """A house rule with a time, e.g. 23:00 "Ramen dicht": it comes by itself, once an evening. Only while there is a
        party (music on), and it waits for a notice, a pause or a round of a game to be over."""
        rules = self.cfg.get("house_rules")
        pl = self.src.player
        if not rules or busy or not (pl and pl.get("playing")):
            return
        shown = self.cfg.setdefault("rules_shown", {})
        rule = sp_rules.due(sp_rules.clean(rules), shown, time.localtime(), time.time())
        if rule and not self.party._screen_busy(time.time()):
            shown[rule["id"]] = [rule["at"], time.time()]
            self._save()
            self._show_rule(rule)

    def _loop_error(self):
        """An error in the every-second loop in the last minute, in words for the status light; else ""."""
        e = self.loop_err
        if e and time.time() - e["at"] < 60:
            return "De Hub liep even vast en probeert het opnieuw (" + e["text"] + ")."
        return ""

    def _queue(self, track):
        """The vote's winner into the account's queue, in the background (never under the lock)."""
        def run():
            try:
                self.spotify.queue(track["uri"])
                time.sleep(0.5)
                self.spotify.refresh(with_queue=True)   # Hierna comes back on the screens with the winner in it
            except sp_spotify.SpotifyError as e:
                self.spotify.player_err = "Stem het volgende nummer: " + str(e)
        threading.Thread(target=run, daemon=True, name="hub-queue").start()

    # ---------- Afsluiten and the big pause ----------
    def _music_stop(self, fade):
        """Stop the music for the end of the party or the big pause: on the account (faded out first, then the volume
        back for next time) or on the screens that play it themselves. Returns those screens (to play again).
        In DJ Mode nothing: the DJ stops the music."""
        if not self.acct():
            sids = self._resolve([])
            self._enqueue(sids, "pause")
            return sids
        sp = self.spotify

        def run():
            vol = (sp.player or {}).get("volume")
            try:
                if fade and vol:
                    for i in range(1, FADE_STEPS + 1):
                        sp.set_volume(vol * (FADE_STEPS - i) // FADE_STEPS)
                        time.sleep(FADE_S / FADE_STEPS)
                sp.control("pause")
            except sp_spotify.SpotifyError as e:
                sp.player_err = "Afsluiten: " + str(e)
            finally:
                if fade and vol:
                    sp.set_volume(vol)
        threading.Thread(target=run, daemon=True, name="hub-fade").start()
        return []

    def _lights_back(self):
        """The lights back as they were before the party (the snapshot "Aan" made), in the background."""
        def run():
            try:
                self.lights.switch(False)
            except sp_lights.LightsError as e:
                self.lights.err = str(e)
        threading.Thread(target=run, daemon=True, name="hub-lights-back").start()

    def _thanks(self, e):
        """Under the lock. The last song is over: the thank-you screen, then the music and the lights. Direct
        afsluiten: everything back now. Rustig afronden: the music fades out, the lights go warm white, and after
        the delay (end_delay minutes) they go back too."""
        e.update(phase="thanks", at=time.time())
        self.brk = None
        direct = e["profile"] == "direct"
        self._music_stop(fade=not direct)
        if direct or not e["delay"]:
            e["done"] = True
            self._lights_back()

    def _end_tick(self):
        """Every second: has the last song started, or ended? Is it time to put everything back?"""
        with self.lock:
            e = self.end
            if not e or e.get("phase") == "on":
                return
            if e["phase"] == "soon":   # the Party Break's time is a guess: only the host starts the last song
                return
            p = self.src.player or {}
            song = p.get("id", "") if p.get("title") else ""
            out = not p.get("playing") and p.get("duration") and p.get("progress", 0) >= p["duration"] - 5000
            if e["phase"] == "vote" and e.get("last_id") and song == e["last_id"]:
                e["phase"] = "last"
            elif e["phase"] == "last" and (song != e["last_id"] or out):
                self._thanks(e) if e["kind"] == "end" else self._pause_on(e)
            elif e["phase"] == "thanks" and not e.get("done") and time.time() >= e["at"] + e["delay"] * 60:
                e["done"] = True
                self._lights_back()

    def _ha_state(self):
        """Under the lock. What Home Assistant hears about, as a snapshot: a change is an event."""
        e, p, b, n = self.end, self.party, self.brk, self.notice
        show = p.bingo and p.bingo.get("show")
        ny = self.newyear()
        return {"end": (e["kind"], e["phase"]) if e else None, "brk": (b["id"], bool(b.get("resumed"))) if b else None,
                "bingo": show["until"] if show else 0, "winner": p.winner_until,
                "ny": ny["year"] if ny and not ny.get("demo") and 0 <= self.now_ms() - ny["at"] < 15000 else 0,
                "notice": n["id"] if n else "", "song": p.song, "welcome": self.welcome_at, "party": p.ha_state(time.time())}

    def _ha_events(self):
        """Every second: what changed since the last time goes to Home Assistant as an event (feestdisplay, with a
        type), for the host's own automations. Nothing on the first look: then nothing is new."""
        out = []
        with self.lock:
            now, was = self._ha_state(), getattr(self, "ha_prev", None)
            self.ha_prev = now
            if was is None:
                self.party.ha_new = []
                return
            e, p = self.end, self.party
            if now["welcome"] != was["welcome"]:
                out.append(("welkomstshow", {}))
            # The welcome show by itself: when the first song of the day plays (and after a Party Break, below). The day
            # is noted once it really plays, so a restart (an update) before that doesn't lose it.
            pl = self.src.player
            if (self.cfg.get("welcome_auto", True) and pl and pl.get("id") and pl.get("playing") and not self.end
                    and time.time() - pl["at"] < 15 and self.cfg.get("welcome_day") != time.strftime("%Y-%m-%d")):
                self.welcome_due = True
            if now["end"] != was["end"]:
                if now["end"]:
                    kind, phase = now["end"]
                    title = e.get("title", "") if kind == "pause" else ""
                    out.append(({("pause", "soon"): "party_break_gepland", ("pause", "vote"): "party_break_stemmen",
                                 ("pause", "last"): "party_break_laatste_nummer", ("pause", "on"): "party_break_begint",
                                 ("end", "vote"): "afsluiten_stemmen", ("end", "last"): "afsluiten_laatste_nummer",
                                 ("end", "thanks"): "bedankscherm"}[(kind, phase)],
                                {"title": title, "resume": e.get("resume", ""),
                                 "at": datetime.datetime.fromtimestamp(e["until"]).strftime("%H:%M")}
                                if kind == "pause" else {}))
                elif was["end"][0] == "pause":
                    out.append(("party_break_voorbij" if was["end"][1] == "on" else "party_break_gestopt", {}))
                    if was["end"][1] == "on" and self.cfg.get("welcome_auto", True):
                        self.welcome_due = True   # the party goes on: welcome everybody back
                else:
                    out.append(("afsluiten_klaar" if was["end"][1] == "thanks" else "afsluiten_gestopt", {}))
            if now["brk"] != was["brk"]:
                if now["brk"] and (not was["brk"] or was["brk"][0] != now["brk"][0]):
                    out.append(("pauze_begint", {"title": self.brk.get("title", ""), "minutes": self.brk.get("minutes", 0)}))
                if was["brk"] and not was["brk"][1] and (not now["brk"] or now["brk"][1]):
                    out.append(("pauze_voorbij", {}))
            if now["bingo"] and now["bingo"] != was["bingo"]:
                out.append(("bingo", {"name": p.bingo["show"]["name"], "rank": p.bingo["show"]["rank"]}))
            if now["winner"] > time.time() and now["winner"] != was["winner"]:
                top = p.top()
                out.append(("winnaar" if p.winner_kind == "winner" else "tussenstand", {"name": top[0][0] if top else ""}))
            if now["ny"] and now["ny"] != was["ny"]:
                out.append(("nieuwjaar", {"year": now["ny"]}))
            if now["notice"] and now["notice"] != was["notice"]:
                out.append(("melding", {"text": self.notice["text"], "style": self.notice["style"]}))
            if now["song"] and now["song"] != was["song"]:
                pl = self.src.player or {}
                out.append(("nummer", {"title": pl.get("title", ""), "artist": pl.get("artist", "")}))
            out += p.ha_events(was["party"], now["party"])
            out = [(k, {f: sp_rules.plain(v) if isinstance(v, str) and k != "nummer" else v for f, v in d.items()}) for k, d in out]
        for kind, data in out:   # outside the lock: Home Assistant is called in the background
            self.lights.fire(kind, data)

    def pause_start(self, b):
        """Under the lock. The Party Break, wound down like Afsluiten. It never starts by itself. The host starts it now,
        or sets about when it will be: in so many minutes ("in", the slider) or at a time ("start", HH:MM). That time
        is a guess, so the screens say "Party Break rond 21:30" and nothing happens when it comes: the host starts the
        last song (the one playing then, one the guests vote for, or none) or the break from the dashboard."""
        resume = str(b.get("resume", "")).strip()
        if resume and not re.fullmatch(r"\d{1,2}:\d{2}", resume):
            return "Vul de tijd in als 14:30."
        last = b.get("last") if b.get("last") in ("now", "vote", "none") else "now"
        if last == "vote" and self.dj.live:
            return self._no_vote()
        if last == "vote" and not self.spotify.linked():
            return "Koppel eerst Spotify bij Muziek bedienen: de Hub zet het gekozen nummer in de wachtrij."
        start = str(b.get("start", "")).strip()
        try:
            mins = max(0, min(120, int(b.get("in") or 0)))   # the slider: in so many minutes (0: now)
        except (TypeError, ValueError):
            mins = 0
        until = self._next_time(start) if start else time.time() + mins * 60
        if until is None:
            return "Vul de begintijd in als 21:30."
        self.cfg["pause_last"] = last
        self.cfg["pause_in"] = mins
        self._save()
        e = {"id": secrets.token_hex(4), "kind": "pause", "phase": "soon", "at": time.time(), "set_at": time.time(), "until": until,
             "last": last, "last_id": "", "resume": resume, "music": bool(b.get("music", True)),
             "title": sp_party._clean(b.get("title", ""), 80) or "Feest gepauzeerd",
             "text": sp_party._clean(b.get("text", ""), 160)}
        self.end = e
        if not start and not mins:
            self._pause_last(e)
        return ""

    @staticmethod
    def _next_time(hhmm):
        """The next time the clock says HH:MM (today, or after midnight tomorrow), as a timestamp; None if not a time."""
        if not re.fullmatch(r"\d{1,2}:\d{2}", hhmm) or int(hhmm.split(":")[0]) > 23 or int(hhmm.split(":")[1]) > 59:
            return None
        now = datetime.datetime.now()
        t = now.replace(hour=int(hhmm.split(":")[0]), minute=int(hhmm.split(":")[1]), second=0, microsecond=0)
        if t <= now:
            t += datetime.timedelta(days=1)
        return t.timestamp()

    def _no_vote(self):
        return "Stemmen kan niet in DJ Mode: de DJ kiest het laatste nummer." if self.dj.on else \
            f"Stemmen kan niet met {self.dj.device}: de Hub kan daar geen nummer klaarzetten."

    def _pause_last(self, e):
        """Under the lock. The countdown is over (or there was none): the last song before the pause."""
        p = self.src.player or {}
        playing = (self.dj.live or self.spotify.linked()) and p.get("title") and p.get("playing")
        if e["last"] == "vote" and self.acct():
            was = self.party.next_on
            if not self.party.set_next(True):
                e.update(phase="vote", last_id="", next_was=was)
                return
        if e["last"] != "none" and playing:
            e.update(phase="last", last_id=self.party.song)
            return
        self._pause_on(e)

    def _pause_on(self, e):
        """Under the lock. Feest gepauzeerd: the music fades out and stops, the lights go warm white."""
        if "next_was" in e:
            self.party.next_on = e["next_was"]
        self.brk = None
        acct = e["music"] and self.acct()
        e.update(phase="on", at=time.time(), acct=acct, paused=self._music_stop(fade=True) if e["music"] else [])

    def end_start(self, b):
        """Under the lock. Afsluiten: the last song is the one playing now ("now"), one the guests vote for ("vote"),
        or none: the thank-you screen right away ("none")."""
        last = b.get("last") if b.get("last") in ("now", "vote", "none") else "now"
        profile = "direct" if b.get("profile") == "direct" else "rustig"
        self.cfg["end_profile"] = profile
        self._save()
        p = self.src.player or {}
        playing = (self.dj.live or self.spotify.linked()) and p.get("title") and p.get("playing")
        e = {"id": secrets.token_hex(4), "kind": "end", "profile": profile, "delay": int(self.cfg.get("end_delay", 10)),
             "last": last, "phase": "last", "last_id": self.party.song, "at": time.time()}
        if last == "vote":
            if self.dj.live:
                return self._no_vote()
            if not self.spotify.linked():
                return "Koppel eerst Spotify bij Muziek bedienen: de Hub zet het gekozen nummer in de wachtrij."
            was = self.party.next_on
            why = self.party.set_next(True)
            if why:
                return why
            e.update(phase="vote", last_id="", next_was=was)
        self.end = e
        if last == "none" or (last == "now" and not playing):
            self._thanks(e)
        return ""

    def end_clear(self):
        """Under the lock. The big pause is over (the music plays again, the lights get their colour back), or
        Afsluiten is called off or done: the thank-you screen goes, and whatever is still to go back, goes back."""
        e, self.end = self.end, None
        if not e:
            return
        if e["kind"] == "pause" and e["phase"] == "on":
            if e.get("acct"):
                self._account("play")
            self._enqueue(e.get("paused", []), "play")
        elif e["phase"] == "vote":
            self.party.next_on = e.get("next_was", False)
        elif e["phase"] == "thanks" and not e.get("done"):
            self._lights_back()

    def end_due(self):
        """The end time the host set has come (in the last 6 hours, and not answered yet): "HH:MM", else ""."""
        at = self.cfg.get("end_at", "")
        if not re.fullmatch(r"\d{2}:\d{2}", at) or self.end:
            return ""
        now = datetime.datetime.now()
        t = now.replace(hour=int(at[:2]), minute=int(at[3:]), second=0, microsecond=0)
        if t > now:
            t -= datetime.timedelta(days=1)   # 01:00 on the night that started the day before
        key = t.isoformat(timespec="minutes")
        return at if now - t < datetime.timedelta(hours=SUGGEST_H) and key != self.end_dismissed else ""

    def end_screen(self):
        """What the screens show for Afsluiten or the big pause: a pill for the last song, or the whole screen."""
        e = self.end
        if not e:
            return None
        if e["phase"] not in ("thanks", "on"):
            kind = "chosen" if e["phase"] == "vote" and e.get("last_id") else e["phase"]
            # "vote", "chosen" (the guests chose it) or "last": a pill at the top; for the big pause also "soon"
            # (the countdown), and the kind starts with "p-".
            out = {"id": e["id"], "kind": ("p-" if e["kind"] == "pause" else "") + kind}
            if kind == "soon":
                left = e["until"] - time.time()
                if left > PAUSE_PILL_S:   # the countdown only in the last 15 minutes
                    if time.time() - e.get("set_at", 0) > PAUSE_SET_S:
                        return None
                    kind = out["kind"] = "p-set"              # just set: "Party Break ingesteld om 21:30", briefly
                elif left <= 0:
                    kind = out["kind"] = "p-due"              # the time has come; the host decides when
                out["mins"] = max(1, math.ceil((e["until"] - time.time()) / 60))
                out["at"] = datetime.datetime.fromtimestamp(e["until"]).strftime("%H:%M")   # the Hub's clock
            if e["kind"] == "pause" and e["title"] != "Feest gepauzeerd":
                out["title"] = e["title"]   # why the pause is: "We zijn bij het Veerhuys, tot half 3"
            return out
        out = dict(self.party.stats(e["at"]), id=e["id"], kind="thanks" if e["kind"] == "end" else "pause", photos=len(self.album),
                   host=sp_hosts.host(self.cfg), hosts=sp_hosts.marks(self.cfg))
        show = self.album and self.cfg.get("photos_on", True)
        out["album"] = f"http://{lan_addresses()[0]}:{self.port}/album?k={self.cfg['album_key']}" if show else ""
        out["playlist"] = (self.src.player or {}).get("playlist") or ("" if self.dj.live else self.cfg.get("pool_url", ""))
        if e["kind"] == "pause":
            out.update(title=e["title"], text=e["text"], resume=e["resume"])
        return out

    def guest_page_on(self):
        """Is there anything for guests to do? Then the screens' QR code leads to the guest page."""
        p = self.party
        return bool(self.cfg.get("vote_on") or p.quiz_on or self.cfg.get("msg_on") or self.cfg.get("emo_on") or p.next_on or p.bingo
                    or self.cfg.get("req_on") or p.year_on or p.buzz_on or p.nooit_on or p.trivia_on or p.wod_on or p.rad_on or p.tek_on or p.race_on or p.pijl_on
                    or self.fire_logs() or self.rockets_on())

    def music(self, *own):
        """The song for the screens (the account's, or the DJ's), or None (nothing playing, or not fresh).
        own: the player of a screen's own source; that never counts for the games."""
        p = own[0] if own else self.src.player
        if not p or not p.get("title") or time.time() - p["at"] > 15:
            return None
        if p.get("id") and not own:   # a new song starts its quiz round before any screen or phone sees it
            self.party.on_song(p["id"], p.get("title", ""), p.get("artist", ""), p.get("year", 0))
        out = {k: p.get(k) for k in ("title", "artist", "album", "art", "duration", "progress", "progress_at",
                                     "playing", "next", "device", "id", "lrc")}
        # During the quiz no "Hierna": it would give the next answer away.
        n = 0 if self.party.quiz_on and not own else max(0, min(3, int(self.cfg.get("upnext", 3))))
        out["upnext"] = self.party.name_requests((p.get("upnext") or [])[:n])
        out["lyric_delay"] = int(self.cfg.get("lyric_delay", 0))
        out["lyrics"] = bool(self.cfg.get("lyrics_on", True))   # the dashboard can switch lyrics off on every screen
        out["karaoke"] = bool(self.cfg.get("karaoke"))           # each word lights up as it is sung
        if not p.get("duration"):      # a song from a DJ's history: nobody knows where it is, so no timed lyrics
            out["lyrics"] = False
        if not n:
            out["next"] = ""     # "Geen" in the dashboard: older screens show no "Hierna" either
        return out

    def guest_url(self):
        return f"http://{lan_addresses()[0]}:{self.port}/gast"

    GUEST_PER_PHONE = 90     # guest requests a minute per phone: the page asks every 2 s (30), the rest is for tapping
    GUEST_INK = 240          # ... and for who draws ("Tekenen en raden"): the ink goes to the Hub up to 3 times a second
    GUEST_PER_IP = 1500      # ... and from one address: many phones can share one (a guest router, Docker Desktop)

    def guest_ok(self, ip, voter=None, ink=False):
        """A phone can't flood the hub. voter None: the address only (before the body is read); else that phone,
        by its id (or its address, without one)."""
        ok_id = isinstance(voter, str) and 8 <= len(voter) <= 40 and all(c.isalnum() or c in "-_" for c in voter)
        key, cap = (("ip", ip), self.GUEST_PER_IP) if voter is None else (("i" if ink else "v", voter if ok_id else ip), self.GUEST_INK if ink else self.GUEST_PER_PHONE)
        now = time.time()
        with self.lock:
            if len(self.guest_hits) > 5000:   # forget the windows that are over
                self.guest_hits = {k: v for k, v in self.guest_hits.items() if now - v[1] <= 60}
            n, start = self.guest_hits.get(key, [0, now])
            if now - start > 60:
                n, start = 0, now
            self.guest_hits[key] = [n + 1, start]
            return n < cap

    def search(self, text):
        """Songs for a guest's search, for verzoeknummers. With the Hub's own Spotify login; the same search is
        remembered for 10 minutes and at most one search a second goes to Spotify, so phones don't use up its limit."""
        text = " ".join(text.split())[:60].lower()
        if not self.cfg.get("req_on"):
            return 200, {"ok": False, "msg": "Verzoeknummers staan nu uit."}
        if len(text) < 2:
            return 200, {"ok": False, "msg": "Typ een titel of artiest."}
        with self.lock:
            hit = self.found.get(text)
            if hit and time.time() - hit[0] < 600:
                return 200, {"ok": True, "songs": hit[1]}
            if time.time() - self.searched_at < 1:
                return 200, {"ok": False, "msg": "Het is even druk. Probeer het zo nog eens."}
            self.searched_at = time.time()
        try:
            songs = sp_dj.search(text) if self.dj.on else self.spotify.search(text)
        except (sp_spotify.SpotifyError, sp_dj.DJError) as e:
            return 200, {"ok": False, "msg": str(e)}
        with self.lock:
            if len(self.found) > 300:
                self.found, self.found_uris = {}, {}
            self.found[text] = (time.time(), songs)
            self.found_uris.update((s["uri"], s) for s in songs)
        return 200, {"ok": True, "songs": songs}

    def _request_answer(self, rid, ok) -> bool:
        """The host or a helper answers a guest's request; approved, the Hub puts it in the account's queue (outside the lock).
        False: it is gone. A SpotifyError goes on to whoever asked."""
        with self.lock:
            r = self.party.request_take(rid)
            if not r:
                return False
            r["state"] = "busy" if ok else "no"
        if ok and not self.dj.on:   # in DJ Mode the host passes it on: the DJ decides when
            try:
                self.spotify.queue(r["uri"])
            except sp_spotify.SpotifyError:
                r["state"] = "err"
                raise
        if ok:
            r["state"] = "ok"
        return True

    def _request_auto(self, r):
        """A guest's request without the host: in the queue when it suits the theme. Unsure, or Spotify says no: the host decides.
        Outside the lock: it may ask the internet."""
        theme = self.cfg.get("req_theme", "list")
        good, name = sp_party.sp_wish.fits(theme, r, self.party.pool), sp_party.sp_wish.THEMES.get(theme, ("",))[0]
        what = "de afspeellijst van dit feest" if theme == "list" else f"het thema {name}"
        with self.lock:
            if r["state"] != "wait":   # the host was quicker
                return {"ok": True, "msg": "De host heeft ernaar gekeken."}
            if good is False and self.cfg.get("req_refuse"):
                r["state"] = "no"
                return {"ok": False, "msg": f"Dit nummer past niet bij {what}. Kies een ander nummer."}
            if not good:
                return {"ok": True, "msg": f"Aangevraagd. Dit past misschien niet bij {what}, dus de host kijkt ernaar."}
            r["state"] = "busy"
        try:
            self.spotify.queue(r["uri"])
        except sp_spotify.SpotifyError:
            r["state"] = "wait"
            return {"ok": True, "msg": "Aangevraagd. De host kijkt ernaar."}
        r["state"] = "ok"
        return {"ok": True, "msg": "Goedgekeurd. Je nummer staat in de wachtrij."}

    # ---------- the helpers' page (/hulp) ----------
    def help_on(self) -> bool:
        return bool(self.cfg.get("cohosts_on") and self.cfg.get("help_pin"))

    def help_ok(self, pin, ip) -> bool:
        """Their own PIN, with its own lock: a helper who mistypes never locks the host out, nor the other way round."""
        return self.help_on() and self._pin_try(pin, "help_pin", "hulp " + ip)

    def help_state(self) -> dict:
        with self.lock:
            self._expire()
            return {"hub": self.cfg["name"], "host": sp_hosts.host(self.cfg), "dj": self.dj.on, "game": bool(self.party.games_on()), "notice": {"text": self.notice["text"]} if self.notice else None, **self.party.help_state(not self.dj.on)}

    def help_action(self, action, b):
        """Only these things; the settings, the music and the host's PIN stay out of reach."""
        if not isinstance(b, dict):
            return 400, {"error": "Ongeldige invoer."}
        why, yes = "", b.get("ok") is True
        if action == "answer":
            what = str(b.get("id", ""))
            if b.get("kind") == "message":
                with self.lock:
                    done = self.party.approve(what, yes)
            elif self.dj.on:
                return 400, {"error": "De DJ kiest de nummers."}
            else:
                try:
                    done = self._request_answer(what, yes)
                except sp_spotify.SpotifyError as e:
                    return 400, {"error": str(e)}
            why = "" if done else "Iemand was je voor."
        elif action == "coming":   # the bar or the kitchen needs somebody
            with self.lock:
                why = "" if self.party.bar_coming(str(b.get("id", "")), "Je hulp") else "Iemand was je voor."
        elif action == "mute":
            with self.lock:
                why = self.party.help_mute(str(b.get("key", "")), b.get("on") is True, b.get("mins"))
                if not why:
                    self._save()
        elif action in ("notice", "notice-clear"):   # the dashboard's own, on all screens
            code, obj = self.admin(action, {k: b[k] for k in ("text", "style", "seconds") if k in b})
            if code != 200:
                return code, obj
        else:
            return 404, {"error": "onbekend"}
        return (409, {"error": why}) if why else (200, self.help_state())

    # ---------- the page for the bar and the kitchen (/bar) ----------
    def bar_page_on(self) -> bool:
        return bool(self.cfg.get("bar_on") and self.cfg.get("bar_pin"))

    def bar_ok(self, pin, ip) -> bool:
        return self.bar_page_on() and self._pin_try(pin, "bar_pin", "bar " + ip)

    def bar_state(self) -> dict:
        with self.lock:
            return {"hub": self.cfg["name"], "host": sp_hosts.host(self.cfg), "help": bool(self.party.helpers_here()) or self.help_on(), **self.party.bar_state()}

    def bar_action(self, action, b):
        """Orders, what has run out, and asking for somebody; nothing else is in reach from here."""
        if not isinstance(b, dict):
            return 400, {"error": "Ongeldige invoer."}
        what, p = str(b.get("id", "")), self.party
        with self.lock:
            if action == "order":
                why = p.bar_move(what, str(b.get("state", "")))
            elif action == "out":
                why = p.bar_out(what, b.get("is") is True)
            elif action == "call":
                why = p.bar_call(b.get("text"), str(b.get("station", "")))
            elif action == "call-done":
                why = p.bar_call_done(what)
            else:
                return 404, {"error": "onbekend"}
            if not why and action in ("order", "out"):
                self._save()
        return (409, {"error": why}) if why else (200, self.bar_state())

    # ---------- the DJ page (/dj) ----------
    @staticmethod
    def _same(song):
        return lambda r: sp_key.same_song(song.get("artist", ""), song.get("title", ""), r["artist"], r["title"])

    def dj_url(self):
        # After the #: a browser never sends that part along, so the key stays out of every log.
        return f"http://{lan_addresses()[0]}:{self.port}/dj#{self.cfg['dj_key']}"

    def dj_ok(self, key):
        return secrets.compare_digest(str(key).encode(), self.cfg["dj_key"].encode())

    def dj_state(self):
        """What the guests want, for the DJ: their requests (the most wanted first) with key and tempo, their messages
        and the skip votes."""
        self.admin_seen = time.time()   # keep "now playing" fresh, also without a screen
        with self.lock:
            p, t = self.party, time.time()
            out = {"on": self.dj.on, "hub": self.cfg["name"], "host": self.cfg.get("host", ""), "dj": self.cfg.get("dj_name", "")}
            if not self.dj.on:
                return out
            now = self.dj.now()

            def row(r):
                k = self.dj.key(r["artist"], r["title"])
                return {**{f: r[f] for f in ("id", "name", "title", "artist", "art")}, "votes": len(r["votes"]) + 1,
                        "ago": int(t - r["at"]), **k, "fits": sp_key.fits((now or {}).get("cam"), k.get("cam"))}
            out.update(app=sp_dj.NAMES[self.dj.kind], error=self.dj.player_err, now=now, library=self.dj.reader.lib is not None,
                       reqs=[row(r) for r in p.wishes()], soon=[row(r) for r in p.reqs if r["state"] == "ok"],
                       notes=[{**{f: n[f] for f in ("id", "name", "text", "only")}, "ago": int(t - n["at"])} for n in reversed(p.notes)],
                       sent=[{**{f: m[f] for f in ("id", "text", "urgent", "answer", "by")}, "reply": m.get("reply", ""), "ago": int(t - m["at"])} for m in reversed(p.dj_msgs[-5:])],
                       helpers=p.helpers_here(), helping=[c["name"] for c in sp_hosts.of(self.cfg)], decor=self.decor(),
                       req_on=bool(self.cfg.get("req_on")), msg_on=bool(self.cfg.get("msg_on")),
                       votes=[len(p.voters), p.need()] if self.cfg.get("vote_on") else None, guest=self.guest_url())
            return out

    def dj_action(self, action, b):
        with self.lock:
            if not self.dj.on:
                return 400, {"error": "DJ Mode staat uit."}
            if action == "request":   # wait -> ok ("straks") or no; ok -> played, or back to wait
                r = next((r for r in self.party.reqs if r["id"] == str(b.get("id", "")) and r["state"] in ("wait", "ok")), None)
                if not r or b.get("state") not in ("ok", "no", "played", "wait"):
                    return 404, {"error": "Dat verzoek is er niet meer."}
                r["state"] = b["state"]
            elif action == "note":
                self.party.notes = [n for n in self.party.notes if n["id"] != str(b.get("id", ""))]
            elif action == "host":
                wrong = self.party.dj_say(str(b.get("text", "")), bool(b.get("urgent")))
                if wrong:
                    return 400, {"error": wrong}
            elif action == "open":
                self.party.set_requests(bool(b.get("on")))
                self._save()
            else:
                return 404, {"error": "onbekend"}
        return 200, self.dj_state()

    def guest_state(self, voter):
        with self.lock:
            self.party.seen(voter)
            out = self.party.guest(voter)
            m = self.music()
            hidden = self.party.hides_song()
            out["song"] = None if not m or hidden else {"title": m["title"], "artist": m["artist"], "id": m.get("id") or "", "art": m.get("art") or ""}
            out["jam"] = self.jam_now()
            out["dj"] = self.dj.on
            out["dj_calls"] = self.party.dj_calls(voter) if self.dj.on else []
            if sp_hosts.helps(out["co"]):   # the bar or the kitchen needs somebody
                out["dj_calls"] += self.party.bar_wanted()
            out["bar"] = self.party.bar_guest(voter) if self.cfg.get("bar_on") and self.cfg.get("bar_menu") else None
            if not self.dj.on:
                out["wishes"] = []   # voting for each other's requests is for the DJ page
            out["hub"] = self.cfg["name"]
            if out["co"] & 3 == 2 or self.help_on() and out["co"] & 3:   # the host's own phone, or a helper's: the way to the dashboard or /hulp, and how much waits there
                out["help"] = len(self.party.msgs) + (0 if self.dj.on else sum(r["state"] == "wait" for r in self.party.reqs)) + len(self.party.bar_wanted())
            elif self.bar_page_on() and out["co"] & 48:   # at the bar or in the kitchen: the way to /bar
                out["help"] = sum(o["state"] == "new" for o in self.cfg["bar_orders"])
            out["host"] = sp_hosts.host(self.cfg)
            out["album"] = any(a.get("voter") == voter for a in self.album)   # guests see their own photos only
            # While the host shows the album on the screens (photos on), every guest may see and download all of it.
            show = (self.cfg.get("album_show", "off") != "off" or self.cfg.get("album_now")) and \
                self.cfg.get("photos_on", True) and self.album
            out["album_all"] = f"/album?k={self.cfg['album_key']}" if show else ""
            out["decor"] = self.decor()
            out["fire"] = {"wait": self.party.logs.wait(voter)} if self.fire_logs() and self.plays() else None   # without music the hearth is out
            out["rocket"] = {"wait": self.party.rockets.wait(voter), "wishes": [w.format(year=self.new_year()) for w in sp_party.WISHES],
                             "colors": sp_party.SHELL_COLORS, "shapes": sp_party.SHELLS,
                             "ready": {"mine": self.party.ready.get(voter), "n": len(self.party.ready)} if self.party.ready_open() else None} if self.rockets_on() else None
            if self.party.muted(voter):   # their page doesn't offer what wouldn't arrive
                out["stil"] = self.party.mute_left(voter)   # for a while: the page says for how long
                out.update(msg_on=False, req_on=False, emo=None, fire=None, rocket=None)
            out["nine"] = self.nine()   # the page in purple, like the screens
            out["tap"] = bool(self.cfg.get("tap_on", True))   # a soft tap and a buzz under the finger
            return out

    def nine(self, dj=None):
        """The 999-stand: the look for juicewrld.io, on unless the host switched it off. It comes in with the first song and
        stays for 30 seconds without one, so it doesn't blink between two songs."""
        dj = dj or self.dj
        if dj.kind != "juicewrld" or not self.cfg.get("nine_on", True):
            dj.nine_at = 0.0
        elif (dj.player or {}).get("title"):
            dj.nine_at = time.time()
        return time.time() - dj.nine_at < 30

    def decor(self):
        """The decoration the screens and the guest page show: what the host chose, or "auto" (see holiday())."""
        mode = self.cfg.get("decor", "auto")
        if mode != "auto":
            return "" if mode == "off" else mode
        return holiday(datetime.date.today())

    def fire(self):
        """The fireplace behind the music on the screens: the host's switch, only with the Christmas decoration."""
        if not self.cfg.get("fire_on") or self.decor() != "kerst":
            return None
        p, now = self.party, time.time()
        return {"sound": bool(self.cfg.get("fire_sound", True)),   # crackling, softly
                "full": bool(self.cfg.get("fire_full")),           # only the hearth, the song small in the corner
                "socks": p.socks(now) if self.cfg.get("fire_socks", True) else None,
                "logs": p.logs.view(now) if self.fire_logs() else None}

    def fire_logs(self):
        """May the guests throw logs on the fire?"""
        return bool(self.cfg.get("fire_on") and self.cfg.get("fire_logs", True)) and self.decor() == "kerst"

    @staticmethod
    def new_year():
        """The year the fireworks are for: the coming one, or from January on this one."""
        day = datetime.date.today()
        return day.year + (day.month > 6)

    def rockets_on(self):
        """May the guests set off rockets with their name on them?"""
        return bool(self.cfg.get("rockets")) and self.decor() == "oudnieuw"

    def rockets(self):
        """The guests' rockets for the screens, and the names for the ones that go up by themselves at midnight. None: off."""
        if not self.rockets_on():
            return None
        ready = self.party.ready_view(self.new_year())
        return dict(self.party.rockets.view(), names=self.party.socks(), finale=self.party.finale(), **({"ready": ready} if ready else {}))

    NY_DEMO_S = 120   # the preview starts as the screen and the music begin to go down

    def _demo_on(self, now=None):
        now = time.time() if now is None else now
        return bool(self.ny_demo) and self.ny_demo - 120 <= now <= self.ny_demo + 120

    def ny_demo_set(self, on):
        """Under the lock: the host plays the countdown on every screen, with the music that is on. An error in words, or ""."""
        if not on:
            self.ny_demo = 0.0
            return ""
        t, d, n = time.time(), datetime.datetime.now(), self.notice
        real = min((datetime.datetime(y, 1, 1).timestamp() for y in (d.year, d.year + 1)), key=lambda x: abs(x - t))
        if self.decor() != "oudnieuw":
            return "Zet de decoratie eerst op Oud & nieuw en druk op Opslaan."
        if self.cfg.get("clean"):
            return "Zet eerst Alleen de muziek uit."
        if -300 < real - t < 600:
            return "Het echte aftellen is te dichtbij voor een voorbeeld."
        if not self.screens_on():
            return "Er staat geen scherm aan."
        if self.end or self.sur.active() or self.now_ms() - self.welcome_at < 60000 or (self.brk and not self.brk.get("resumed")) or \
                (n and (not n.get("until") or self.now_ms() < n["until"])) or self.party._screen_busy(t):
            return "Er staat nu iets anders op de schermen. Probeer het zo nog eens."
        self.ny_demo = t + self.NY_DEMO_S
        return ""

    def _countdown(self, now=None):
        """The countdown, midnight and the maker's message are on or about to be: from five minutes before (a show has to be
        over by then), or during the host's preview."""
        now = time.time() if now is None else now
        year = datetime.date.fromtimestamp(now).year
        return self._demo_on(now) or self.decor() == "oudnieuw" and any(
            -300 <= now - datetime.datetime(y, 1, 1).timestamp() <= 125 for y in (year, year + 1))

    def _near_midnight(self):
        """New Year's Eve, a quarter of an hour either side of midnight: that belongs to the countdown and the fireworks."""
        d = datetime.datetime.now()
        return self.decor() == "oudnieuw" and ((d.month, d.day, d.hour) == (12, 31, 23) and d.minute >= 45 or (d.month, d.day, d.hour) == (1, 1, 0) and d.minute < 15)

    def newyear(self):
        """Around midnight on New Year's Eve (two minutes either side), with the New Year decoration on: the moment by
        the Hub's own clock and the Hub's time now, so every screen counts down to the same second whatever its own
        clock says. None the rest of the time."""
        if self.decor() != "oudnieuw":
            return None
        now, year = time.time(), datetime.date.today().year
        if self._demo_on(now):   # a preview: the screens play it as if it were midnight then
            return {"at": round(self.ny_demo * 1000), "now": round(now * 1000), "year": year + (datetime.date.today().month > 1), "demo": 1}
        for y in (year + 1, year):
            at = datetime.datetime(y, 1, 1).timestamp()   # midnight, local time
            if at - 120 <= now <= at + 120:
                return {"at": round(at * 1000), "now": round(now * 1000), "year": y}
        return None

    def yearclock(self, now=None):
        """How long until the new year, for the clock at the top of the screens: in December, with the New Year decoration on. By
        the Hub's clock, like newyear()."""
        now = time.time() if now is None else now
        if now < self.ny_demo + 115 and self._demo_on(now) and self.cfg.get("yearclock", True) and (ny := self.newyear()):   # after the maker's message the clock is back
            return ny if now < self.ny_demo else None
        day = datetime.date.fromtimestamp(now)
        if day.month != 12 or self.decor() != "oudnieuw" or not self.cfg.get("yearclock", True):
            return None
        return {"at": round(datetime.datetime(day.year + 1, 1, 1).timestamp() * 1000), "now": round(now * 1000), "year": day.year + 1}

    def guest_action(self, action, body):
        b = body if isinstance(body, dict) else {}
        voter = str(b.get("voter", ""))[:40]
        if not (8 <= len(voter) <= 40 and all(c.isalnum() or c in "-_" for c in voter)):
            return 400, {"error": "voter"}
        with self.lock:   # what the host decided in the guest list
            if self.party.quiet(voter, action, b):
                return 200, {"ok": False, "wait": 0, "over": True, "n": 0, "msg": "De host heeft dit voor jou uitgezet."}
            own = self.party.own_name(voter)
            if own:
                b = {**b, "name": own}
                if action == "name":
                    return 200, {"ok": False, "msg": f"De host noemt je {own}. Vraag de host om een andere naam."}
            elif action == "name":
                return 200, self.party.new_name(voter, str(b.get("name") or "")[:80])
            elif str(b.get("name") or "").strip():
                b = {**b, "name": self.party.free_name(voter, str(b["name"]))}
        if action == "vote":
            with self.lock:
                n, need, skip = self.party.vote(voter, self.dj.on)
            if self.dj.on:
                return 200, {"votes": [n, need], "msg": "Gestemd. De DJ ziet het."}
            if skip:
                try:
                    self.spotify.control("next")
                except sp_spotify.SpotifyError as e:
                    return 200, {"votes": [n, need], "msg": "Genoeg stemmen, maar overslaan lukte niet: " + str(e)}
                return 200, {"votes": [n, need], "msg": "Genoeg stemmen: het nummer wordt overgeslagen."}
            return 200, {"votes": [n, need], "msg": f"Gestemd. {n} van {need} stemmen."}
        if action == "coming":   # a helper answers the DJ's urgent message
            with self.lock:
                return 200, {"ok": self.party.dj_coming(voter, str(b.get("id", ""))) or self.party.bar_coming_guest(voter, str(b.get("id", "")))}
        if action in ("order", "order-cancel"):   # something from the bar or the kitchen
            with self.lock:
                got = self.party.bar_order(voter, str(b.get("name", "")), b.get("items"), b.get("note")) if action == "order" else self.party.bar_cancel(voter, str(b.get("id", "")))
                if got["ok"]:
                    self._save()
                return 200, got
        if action == "guess":
            with self.lock:
                return 200, self.party.guess(voter, str(b.get("name", "")), str(b.get("text", ""))[:120])
        if action == "hello":   # only the name, for the stockings at the fire
            with self.lock:
                self.party.hello(voter, str(b.get("name", "")))
                return 200, {"ok": True}
        if action in ("log", "rocket"):
            with self.lock:
                p, name = self.party, str(b.get("name", ""))
                if not (self.fire_logs() and self.plays() if action == "log" else self.rockets_on()):
                    return 200, {"ok": False, "wait": 0}
                if action == "rocket" and b.get("ready") is not None:
                    return 200, p.prepare(voter, name, b.get("wish"), b.get("color"), b.get("shape"), off=not b["ready"])
                return 200, p.toss(p.logs, voter, name) if action == "log" else p.shoot(voter, name, b.get("wish"), self.new_year(), color=b.get("color"), shape=b.get("shape"))
        if action == "emoji":
            with self.lock:
                return 200, self.party.emoji(voter, b.get("taps"))
        if action == "message":
            photo, only_dj = "", bool(b.get("dj"))
            if only_dj and not self.dj.on:   # meant for the DJ: never onto the screens instead
                return 200, {"ok": False, "msg": "Er is nu geen DJ om naar te sturen."}
            if b.get("photo") and not only_dj:
                with self.lock:
                    if not self.cfg.get("msg_on"):
                        return 200, {"ok": False, "msg": "Berichten sturen staat nu uit."}
                    if not self.cfg.get("photos_on", True):
                        return 200, {"ok": False, "msg": "Foto's sturen staat nu uit. Stuur je bericht zonder foto."}
                    if len(self.album) >= self.ALBUM_MAX:
                        return 200, {"ok": False, "msg": "Het fotoalbum is vol. Stuur een bericht zonder foto."}
                photo = self.save_photo(str(b["photo"]))
                if not photo:
                    return 200, {"ok": False, "msg": "Die foto lukte niet. Probeer een andere."}
            with self.lock:
                out = self.party.message(voter, str(b.get("name", "")), str(b.get("text", ""))[:200], photo, only_dj)
                if photo and out.get("ok"):
                    self.album.insert(0, {"id": photo, "voter": voter, "name": self.party.names.get(voter, "Gast"),
                                          "text": sp_party.clean_lines(b.get("text", ""), sp_party.MSG_MAX), "at": int(time.time())})
                    self._save_album()
                elif photo:
                    self.delete_photo(photo)
                return 200, out
        if action == "next":
            try:
                i = int(b.get("i", -1))
            except (TypeError, ValueError):
                i = -1
            with self.lock:
                return 200, self.party.next_vote(voter, str(b.get("name", "")), i)
        if action == "search":
            return self.search(str(b.get("q", "")))
        if action == "request":
            with self.lock:
                song = self.found_uris.get(str(b.get("uri", "")))
                if not song:
                    return 200, {"ok": False, "msg": "Zoek het nummer eerst opnieuw."}
                pl = self.src.player or {}
                auto = bool(self.cfg.get("req_auto")) and not self.dj.on
                got = self.party.request(voter, str(b.get("name", "")), song, self._same(song) if self.dj.on else None,
                                         [pl, *(pl.get("upnext") or [])] if auto else None)
                if not (auto and got["ok"]):
                    return 200, got
                r = self.party.reqs[-1]
            return 200, self._request_auto(r)
        if action == "wish":
            with self.lock:
                if not self.dj.on:
                    return 200, {"ok": False, "msg": "Stemmen op verzoeken kan alleen met een DJ."}
                return 200, self.party.wish_vote(voter, str(b.get("id", "")))
        if action == "bingo":
            with self.lock:
                return 200, self.party.bingo_claim(voter, str(b.get("name", "")))
        if action == "year":
            with self.lock:
                return 200, self.party.year_guess(voter, str(b.get("name", "")), b.get("year"))
        if action == "buzz":
            with self.lock:
                if "text" in b:   # "Ik speel mee": the title, typed by who was first
                    return 200, self.party.buzz_answer(voter, str(b.get("text", "")))
                return 200, self.party.buzzer(voter, str(b.get("name", "")))
        if action == "nooit":   # "Ik heb nog nooit…": did (wel gedaan) and named (my name may show)
            with self.lock:
                return 200, self.party.nooit_answer(voter, str(b.get("name", "")), b.get("did") is True, b.get("named") is True)
        if action == "trivia":  # PubQuiz: the guest's answer (pick: an option, or text)
            with self.lock:
                return 200, self.party.trivia_answer(voter, str(b.get("name", "")), str(b.get("text", "")), b.get("pick"))
        if action == "rad":     # Rad van fortuin: join (sign up or out), or rule (the rule they make)
            with self.lock:
                if "join" in b:
                    return 200, self.party.rad_join(voter, str(b.get("name", "")), b.get("join") is True)
                return 200, self.party.rad_rule(voter, str(b.get("rule", "")))
        if action == "wod":     # "Waarheid of durven": join (sign up or out), or choice (truth, dare or swap)
            with self.lock:
                if "join" in b:
                    return 200, self.party.wod_join(voter, str(b.get("name", "")), b.get("join") is True)
                return 200, self.party.wod_choose(voter, str(b.get("choice", "")))
        if action == "tek":     # Tekenen en raden: join (sign up or out), pick (one of the three words), or a guess
            with self.lock:
                if "join" in b:
                    return 200, self.party.tek_join(voter, str(b.get("name", "")), b.get("join") is True)
                if "pick" in b:
                    return 200, self.party.tek_choose(voter, b.get("pick"))
                return 200, self.party.tek_guess(voter, str(b.get("name", "")), str(b.get("text", ""))[:60])
        if action == "race":    # the Pakjesrace: join (sign up or out), or n (how often they tapped this race)
            with self.lock:
                if "join" in b:
                    return 200, self.party.race_join(voter, str(b.get("name", "")), b.get("join") is True)
                return 200, self.party.race_tap(voter, str(b.get("id", "")), b.get("n"))
        if action == "pijl":    # Vuurpijl op scherp: join (sign up or out), or stop (take the points)
            with self.lock:
                if "join" in b:
                    return 200, self.party.pijl_join(voter, str(b.get("name", "")), b.get("join") is True)
                return 200, self.party.pijl_stop(voter, str(b.get("id", "")))
        if action == "ink":     # ... and what the one who draws has drawn since the last time
            with self.lock:
                return 200, self.party.tek_ink(voter, str(b.get("id", "")), b.get("at"), b.get("ink"))
        return 404, {"error": "onbekend"}

    # ---------- the photo album ----------
    PHOTO_MAX = 3 * 1024 * 1024   # bytes; the guest page sends them resized (about 200 KB)
    ALBUM_MAX = 300               # photos; the host deletes some to make room

    @staticmethod
    def photo_id_ok(pid):
        return len(pid) == 16 and all(c in "0123456789abcdef" for c in pid)

    def save_photo(self, data_url):
        """A JPEG or PNG from the guest page (a data: URL) into <data>/fotos; its id, or '' when it is not a photo."""
        try:
            raw = base64.b64decode(data_url.split(",", 1)[-1], validate=True)
        except ValueError:
            return ""
        if len(raw) > self.PHOTO_MAX or not (raw[:3] == b"\xff\xd8\xff" or raw[:8] == b"\x89PNG\r\n\x1a\n"):
            return ""
        pid = secrets.token_hex(8)
        self.photo_dir.mkdir(parents=True, exist_ok=True)
        (self.photo_dir / (pid + ".jpg")).write_bytes(raw)
        return pid

    def _save_album(self):
        self.photo_dir.mkdir(parents=True, exist_ok=True)
        tmp = self.photo_dir / "album.tmp"
        tmp.write_text(json.dumps(self.album, ensure_ascii=False), "utf-8")
        os.replace(tmp, self.photo_dir / "album.json")

    def album_for(self, voter="", key="", admin=False):
        """The photos someone may see: all of them with the PIN or the slideshow's key, else the guest's own."""
        everything = admin or (key and secrets.compare_digest(str(key), self.cfg["album_key"]))
        return [{k: a.get(k) for k in ("id", "name", "text", "at")} for a in self.album
                if everything or (voter and a.get("voter") == voter)], bool(everything)

    def album_zip(self):
        """All photos in one zip (stored, not compressed: JPEGs don't shrink)."""
        import io
        import zipfile
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
            for i, a in enumerate(reversed(self.album), 1):
                try:
                    raw = (self.photo_dir / (a["id"] + ".jpg")).read_bytes()
                except OSError:
                    continue
                name = "".join(c for c in a.get("name", "") if c.isalnum() or c in " -_")[:24].strip() or "gast"
                ext = "png" if raw[:4] == b"\x89PNG" else "jpg"
                z.writestr(f"{i:03d} {name}.{ext}", raw)
        return buf.getvalue()

    # ---------- back-up ----------
    BACKUP_MAX = 200 * 1024 * 1024   # bytes: a full album of guest photos (about 200 KB each) fits many times

    def backup_zip(self):
        """Under the lock. hub.json (with the Spotify and Home Assistant tokens: the file is secret) without the PIN,
        and the album (fotos/album.json and the photos). The PIN stays with each Hub: the one you restore on keeps its own."""
        import io
        import zipfile
        cfg = {k: v for k, v in self.cfg.items() if k not in ("pin", "pin_chosen", "help_pin", "bar_pin", "bar_orders")}
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("hub.json", json.dumps(cfg, indent=2, ensure_ascii=False))
            album = [a for a in self.album if (self.photo_dir / (a["id"] + ".jpg")).is_file()]
            z.writestr("fotos/album.json", json.dumps(album, ensure_ascii=False))
            for a in album:
                z.write(self.photo_dir / (a["id"] + ".jpg"), "fotos/" + a["id"] + ".jpg", zipfile.ZIP_STORED)
        return buf.getvalue()

    def restore_zip(self, raw):
        """A back-up from backup_zip back on this Hub: its settings and album replace these; the PIN stays this Hub's.
        Only hub.json, fotos/album.json and fotos/<id>.jpg are taken, each within its size, and nothing is written
        before the whole file checks out. (code, obj)."""
        import io
        import zipfile
        bad = (400, {"error": "Dit is geen back-up van een FeestDisplay Hub."})
        try:
            z = zipfile.ZipFile(io.BytesIO(raw))
            infos = z.infolist()
        except (zipfile.BadZipFile, ValueError):
            return bad
        names = {i.filename for i in infos}
        if "hub.json" not in names or "fotos/album.json" not in names or len(names) != len(infos):
            return bad
        photos, total = {}, 0
        for i in infos:
            n = i.filename
            pid = n[len("fotos/"):-len(".jpg")] if n.startswith("fotos/") and n.endswith(".jpg") else ""
            if n not in ("hub.json", "fotos/album.json") and not self.photo_id_ok(pid):
                return 400, {"error": f"Onbekend bestand in de back-up: {n[:60]}"}
            limit = self.PHOTO_MAX if pid else 4 * 1024 * 1024
            total += i.file_size
            if i.file_size > limit or total > self.BACKUP_MAX:
                return 400, {"error": "De back-up is te groot."}
        try:
            cfg = json.loads(z.read("hub.json"))
            album = json.loads(z.read("fotos/album.json"))
            for i in infos:
                if i.filename.endswith(".jpg"):
                    data = z.read(i)
                    if len(data) > self.PHOTO_MAX:   # file_size is what the zip says; this is what it holds
                        return bad
                    photos[i.filename[len("fotos/"):-len(".jpg")]] = data
        except (zipfile.BadZipFile, ValueError, KeyError, OSError, RuntimeError, EOFError):
            return bad
        if not (isinstance(cfg, dict) and isinstance(album, list)
                and all(isinstance(a, dict) and a.get("id") in photos for a in album)):
            return bad
        with self.lock:
            for k in ("pin", "pin_chosen", "help_pin", "bar_pin", "bar_orders"):
                cfg.pop(k, None)
                if k in self.cfg:
                    cfg[k] = self.cfg[k]
            self.cfg.clear()            # in place: Spotify and the games hold this very dict
            self.cfg.update(cfg)
            self.dj.setup()
            self.lights = sp_lights.Lights(self.cfg, self._save_locked)   # it holds cfg["lights"] itself
            self.jam, self.jam_acct, self.jam_note = self.cfg.get("jam", ""), self.cfg.get("jam_acct"), ""
            self.cfg.setdefault("album_key", secrets.token_urlsafe(12))
            self.cfg.setdefault("dj_key", secrets.token_urlsafe(12))
            self.cfg.setdefault("ha_key", secrets.token_urlsafe(18))
            self._save()
            self.photo_dir.mkdir(parents=True, exist_ok=True)
            for pid, data in photos.items():
                (self.photo_dir / (pid + ".jpg")).write_bytes(data)
            for a in self.album:        # this Hub's own photos that are not in the back-up
                if a.get("id") not in photos:
                    (self.photo_dir / (a["id"] + ".jpg")).unlink(missing_ok=True)
            self.album = album
            self._save_album()
        return 200, {"ok": True, "photos": len(album)}

    @staticmethod
    def photo_day(a):
        """The day a photo came in, by the Hub's clock: "2026-12-06"."""
        return time.strftime("%Y-%m-%d", time.localtime(a.get("at") or 0))

    def album_days(self):
        """[{day, n}], newest day first: for the dashboard's day choice."""
        days = {}
        for a in self.album:
            d = self.photo_day(a)
            days[d] = days.get(d, 0) + 1
        return [{"day": d, "n": n} for d, n in sorted(days.items(), reverse=True)]

    def slideshow(self, halted=None):
        """The album on the screens: by hand from the dashboard, or (when the dashboard says so) while the music is
        paused or a break runs. None otherwise."""
        # Photos switched off in the dashboard: no slideshow either (a pause shows the pause sign only).
        if not self.album or not self.cfg.get("photos_on", True):
            return None
        # Afsluiten and the Party Break have the screens to themselves, from the last song on: the music that stops then
        # is no pause. A Party Break that only waits for its time changes nothing yet.
        if self.end_busy():
            return None
        if not self.cfg.get("album_now"):
            if self.cfg.get("album_show", "off") != "pause":
                return None
            if not ((self.music_paused() if halted is None else halted) or (self.brk and not self.brk.get("resumed"))):
                return None
        # One day chosen in the dashboard: that day's photos in a random order (the same order on every screen),
        # with the date on the screens. A day without photos (deleted since): all of them.
        day = self.cfg.get("album_day", "")
        pick = [a for a in self.album if self.photo_day(a) == day] if day else []
        if pick:
            pick = random.Random(day).sample(pick, min(60, len(pick)))
        else:
            day, pick = "", self.album[:60]
        return {"photos": [{k: a.get(k) for k in ("id", "name", "text", "at")} for a in pick], "day": day,
                "url": f"http://{lan_addresses()[0]}:{self.port}/album?k={self.cfg['album_key']}"}

    def end_busy(self):
        """Afsluiten or the Party Break runs: its vote, its last song or its own screen."""
        return bool(self.end) and self.end["phase"] != "soon"

    def music_paused(self):
        """The host paused the music. With Spotify linked at the Hub: a song that stopped (after a few minutes on pause
        Spotify reports no song at all, the device went idle; that is still the host's pause). Nothing played yet, or
        it played out, is no pause: then the screens say "Zet muziek aan in Spotify". Without Spotify at the Hub (a
        screen with its own Spotify login): what the screens report, a song on them and none of them playing."""
        if self.dj.on:   # a deck standing still is the DJ's business, not a paused party
            return False
        if self.dj.live or self.spotify.linked():
            p = self.src.player
            if p and p.get("title"):
                self.held = not p.get("playing")
            return self.held
        heard = self._screens_with_music()
        return bool(heard) and not any(s["playing"] for s in heard)

    def _screens_with_music(self):
        t = time.time()
        return [s for s in self.screens.values() if t - s["seen"] < ONLINE_S and s.get("song")]

    def delete_photo(self, pid):
        if not self.photo_id_ok(pid):
            return
        with self.lock:
            self.album = [a for a in self.album if a["id"] != pid]
            self._save_album()
            for m in self.party.shown + self.party.msgs + ([self.party.msg_now] if self.party.msg_now else []):
                if m.get("photo") == pid:
                    m["photo"] = ""
        try:
            (self.photo_dir / (pid + ".jpg")).unlink()
        except OSError:
            pass

    def _save(self):
        tmp = self.file.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.cfg, indent=2), "utf-8")
        os.replace(tmp, self.file)

    @staticmethod
    def now_ms():
        return int(time.time() * 1000)

    def _expire(self):
        t = self.now_ms()
        if self.notice and self.notice["until"] and self.notice["until"] < t:
            self.notice = None
        if self.brk and not self.brk.get("resumed") and self.brk["until"] < t:
            # The break is over: the music goes on where it was paused.
            self.brk["resumed"] = True
            if self.brk.get("music"):
                self._enqueue(self.brk["paused"], "play")
                if self.brk.get("acct"):
                    self._account("play")
        if self.brk and self.brk["until"] + AFTER_BREAK_S * 1000 < t:
            self.brk = None
        self.ident = {k: v for k, v in self.ident.items() if v > t}
        old = time.time() - CMD_TTL_S
        self.queue = {k: [c for c in v if c["at"] > old] for k, v in self.queue.items() if any(c["at"] > old for c in v)}

    def _resolve(self, targets, need_ctl=True):
        """The screens a command goes to: the chosen ones, or every online screen that can control its music (in DJ
        Mode none can: the music is the DJ's)."""
        if need_ctl and self.dj.live:
            return []
        t = time.time()
        ids = targets or [k for k, s in self.screens.items() if t - s["seen"] < ONLINE_S]
        return [k for k in ids if k in self.screens and (self.screens[k].get("ctl") or not need_ctl)]

    def _enqueue(self, sids, cmd):
        for sid in sids:
            q = self.queue.setdefault(sid, [])
            q.append({"id": secrets.token_hex(4), "cmd": cmd, "at": time.time()})
            del q[:-10]

    @staticmethod
    def _for(item, sid):
        return item if item and (not item["targets"] or sid in item["targets"]) else None

    # ---------- screens ----------
    def screen_poll(self, q, ip):
        sid = q.get("id", "")
        if not (4 <= len(sid) <= 40 and all(c.isalnum() or c in "-_" for c in sid)):
            return 400, {"error": "id"}
        kind = q.get("kind", "web") if q.get("kind") in SCREEN_KINDS else "web"
        with self.lock:
            self._expire()
            first = sid not in self.screens
            prev = self.screens.get(sid, {})
            # What the screen reports back: can it control its music, is it playing, how did the last command go.
            res = q.get("res", "")[:160]
            self.screens[sid] = {"name": q.get("name", "")[:60] or kind.upper(), "kind": kind, "ip": ip,
                                 "seen": time.time(), "song": q.get("song", "")[:120], "v": q.get("v", "")[:20],
                                 "ctl": q.get("ctl") == "1", "playing": q.get("playing") == "1",
                                 "res": res or prev.get("res", ""), "ph": q.get("ph", "")[:8],
                                 "lite": q.get("lite", "")[:1]}   # "1"/"0": the light mode; "" on a screen that can't
            if first and len(self.screens) > 200:   # forget the longest-gone screen
                del self.screens[min(self.screens, key=lambda k: self.screens[k]["seen"])]
            # "pro" stays in the answer, always true: older screens only show the hub features when it is.
            out = {"now": self.now_ms(), "hub": self.cfg["name"], "pro": True, "hv": self.version(),
                   "name": self.cfg["names"].get(sid) or self.screens[sid]["name"],
                   "jam": self.jam_now(), "cmds": [{"id": c["id"], "cmd": c["cmd"]} for c in self.queue.pop(sid, [])]}
            w = self.cfg["wifi"]
            wifi = {"ssid": w["ssid"], "password": "" if w["security"] == "nopass" else w["password"],
                    "qr": wifi_qr(w)} if w.get("ssid") else None
            out.update(notice=self._for(self.notice, sid), brk=self._for(self.brk, sid), end=self.end_screen(),
                       wifi=wifi if w.get("show") else None,
                       wifi_big=wifi if self.wifi_big > self.now_ms() else None,   # also when the small code is off
                       ident=sid in self.ident,
                       # The song of the account the music comes from (the hub's Spotify login): screens show this
                       # one, not whatever account happens to be signed in on the TV or in the browser.
                       music=self.music(),
                       # Spotify is linked at the hub only; screens without it say "Koppel je Spotify aan de Hub".
                       spotify=self.dj.live or self.spotify.linked(),
                       site=sp_dj.SITES.get(self.dj.kind, ""),   # what the empty screen asks for
                       dj={"app": sp_dj.NAMES[self.dj.kind], "name": self.cfg.get("dj_name", "")} if self.dj.on else None,   # DJ Mode
                       party=self.party.screen(self.now_ms()),
                       album=self.slideshow(),
                       decor=self.decor(),   # also over the 999-stand
                       nine=self.nine(),
                       lite=self.cfg.get("lite", {}).get(sid),   # the host's choice; None: the screen decides
                       reveal=bool(self.cfg.get("reveal_on", True)),
                       # Sounds: on or off, how loud, and whether this screen plays them (one screen, or all).
                       sound={"on": bool(self.cfg.get("sound_on", True)), "vol": self._sound_vol(), "over": self._sound_vol(over=True),
                              "here": self.cfg.get("sound_screen", "") in ("", sid),
                              "test": self.sound_test["id"] if self.sound_test and time.time() - self.sound_test["at"] < 15 else ""},
                       clean=bool(self.cfg.get("clean")),   # only the music: no QR codes on the screens   # "Nieuw in FeestDisplay" once after an update
                       fire=self.fire(),   # the fireplace behind the music
                       yearclock=self.yearclock(),   # the days down to the seconds, top centre
                       rockets=self.rockets(),   # guests' rockets, with their name
                       newyear=self.newyear(),   # the countdown to midnight on New Year's Eve
                       # With skip votes or the quiz on, the screens' QR code leads to the guest page (Jam there too).
                       guest=self.guest_url() if self.guest_page_on() else "",
                       # What the guest page offers, so the screen can say what scanning does.
                       guest_has={"jam": bool(self.jam_now()), "skip": bool(self.cfg.get("vote_on")),
                                  "quiz": bool(self.party.quiz_on), "msg": bool(self.cfg.get("msg_on")), "emo": bool(self.cfg.get("emo_on")),
                                  "photos": bool(self.cfg.get("msg_on") and self.cfg.get("photos_on", True)),
                                  "next": bool(self.party.next_on), "bingo": bool(self.party.bingo),
                                  "req": bool(self.cfg.get("req_on")),
                                  "year": self.party.year_on, "buzz": self.party.buzz_on,
                                  "nooit": self.party.nooit_on, "trivia": self.party.trivia_on,
                                  "wod": self.party.wod_on, "rad": self.party.rad_on, "tek": self.party.tek_on,
                                  "race": self.party.race_on, "pijl": self.party.pijl_on})
            out["welcome"] = {"at": self.welcome_at, "text": self.cfg.get("welcome_text", ""), "host": sp_hosts.host(self.cfg),
                              "hosts": sp_hosts.marks(self.cfg),
                              **sp_rules.lines(sp_rules.clean(self.cfg.get("house_rules")))} if self.now_ms() - self.welcome_at < 90000 else None
            out["surprise"] = self.sur.screen()
            e = self.end
            warm = bool(e and e["phase"] in ("on", "thanks") and not e.get("done"))
            moment = self._moment(out["newyear"])
            self.lights.tick(q.get("c", "")[:6].lower(), self._dim(), moment, warm)
            self._duck_for(moment)
            out.update(self._own_music(sid))   # this screen has another source than the party
            for k in ("notice", "brk"):
                if out[k]:
                    out[k] = {x: y for x, y in out[k].items() if x not in ("targets", "paused", "resumed", "music")}
            return 200, out

    def _dim(self):
        """The lights dim while the music is paused or during a break."""
        return not self.plays() or bool(self.brk and not self.brk.get("resumed"))

    def plays(self):
        """Is there music now, on the account or on a screen that plays its own?"""
        m = self.music()
        return bool(m.get("playing") if m else any(s["playing"] for s in self._screens_with_music()))

    # How much softer and for how long, per moment: "Belangrijk" almost silent for 5 seconds, the rest about half.
    DUCKS = (("notice-alert", 0.08, 5.0), ("notice", 0.4, 3.0), ("bingo", 0.35, 3.5), ("winner", 0.35, 4.0),
             ("ny", 0.35, 5.0))

    def _sound_vol(self, over=False):
        """How loud the screens' sounds are: the host's slider, and softer when Spotify is softer. 0 to 100 stays under
        the music; "Harder dan Spotify" is 375 to 625, over it at every place of the slider. Spotify's volume from
        before a duck counts, or the sound would go down with the music it has to be heard over. over: the guests' fireworks,
        well over the music whatever the slider says."""
        vol = float(self.cfg.get("sound_vol", 50))
        if self.cfg.get("sound_loud"):
            vol = 375 + 2.5 * vol
        if over:
            vol = 900.0
        if not self.cfg.get("sound_follow", True) or self.dj.live or not self.spotify.linked():
            return vol
        now = self.duck_orig if self.duck_orig is not None else (self.spotify.player or {}).get("volume")
        if now is not None:
            self.last_vol = now
        if self.last_vol is None:   # a device that doesn't tell its volume
            return vol
        # Squared: half the volume sounds about half as loud on most devices. Never below a tenth: Spotify at 0 can also
        # mean that the music comes from somewhere else.
        return round(vol * max(0.1, (self.last_vol / 100) ** 2), 1)

    def _duck_for(self, moment):
        """Under the lock, on every screen's poll: a new moment turns the music down for its sound (once)."""
        if not moment or moment == self.duck_key or moment.startswith("surprise"):   # that one turns it down before its name lands
            return
        self.duck_key = moment
        if not self.cfg.get("duck_on", True) or not self.acct():
            return
        m = self.music()
        if not (m and m.get("playing")):
            return
        level, hold = next(((lv, h) for k, lv, h in self.DUCKS if moment.startswith(k)), (0.4, 3.0))
        self._duck(level, hold)

    # New Year's Eve: from two minutes before midnight the music goes down slowly, it stays a bit softer under the last minute and
    # the first ten seconds of the fireworks, and then comes back.
    NY_LOW, NY_FROM, NY_THERE, NY_BACK, NY_STEP = 0.6, 120, 60, 10, 2.0

    @classmethod
    def _ny_level(cls, left):
        """How loud the music is (1: as it was) with `left` seconds to go; negative: after midnight."""
        if left >= cls.NY_FROM or left <= -cls.NY_BACK:
            return 1.0
        return cls.NY_LOW + (1 - cls.NY_LOW) * max(0.0, left - cls.NY_THERE) / (cls.NY_FROM - cls.NY_THERE)

    def _midnight_music(self, clock=time.time):
        """Every second, under the lock. The volume from before is kept in the settings, so that a Hub that starts again in
        between still brings it back."""
        if self.ny_ride:
            return
        ny, kept, t = self.newyear(), self.cfg.get("ny_vol"), clock()
        at, demo = ny["at"] / 1000 if ny else kept[0] if kept else 0, bool(ny and ny.get("demo"))
        on = bool(ny) and -self.NY_BACK < at - t <= self.NY_FROM
        if not on and not kept or self.cfg.get("ny_done") == at or not self.acct():
            return
        vol = (self.spotify.player or {}).get("volume")
        if not vol:
            return   # unknown, or a device that doesn't let its volume be set
        if not kept:
            m = self.music()
            if not self.cfg.get("duck_on", True) or self.cfg.get("clean") or not (m and m.get("playing")):
                return
        with self.duck_lock:
            orig = kept[1] if kept else self.duck_orig or vol
            self.duck_orig = orig
            self.duck_gen += 1   # a duck that is still down leaves it to this
        self.cfg["ny_vol"] = [at, orig]
        self._save()
        self.ny_ride = True
        sp = self.spotify

        def run():
            level, was = min(1.0, vol / orig), vol
            while self.ny_ride:
                halt = not self.acct() or demo and not self.ny_demo   # a preview that was stopped
                goal = 1.0 if halt else self._ny_level(at - clock())
                level = max(goal, level - 0.06) if goal < level else min(goal, level + 0.16)   # never a jump
                now = max(1, round(orig * level))
                if now != was:
                    sp.set_volume(now)
                    was = now
                if goal == 1.0 and level == 1.0 and (halt or clock() > at):   # not at the very start, where it is still 1 too
                    break
                time.sleep(self.NY_STEP)
            with self.lock:
                self.cfg.pop("ny_vol", None)
                self.cfg["ny_done"] = at
                self._save()
            with self.duck_lock:
                self.duck_orig, self.ny_ride = None, False
        threading.Thread(target=run, daemon=True, name="hub-midnight").start()

    def _duck(self, level, hold):
        """The account's volume down to level (of what it was) for hold seconds, then back. A second moment while it is
        down keeps the volume from before the first, so the music never comes back softer than it was."""
        sp = self.spotify
        if self.ny_ride:
            return   # around midnight it is down already
        with self.duck_lock:
            if self.duck_orig is None:
                vol = (sp.player or {}).get("volume")
                if not vol:
                    return   # unknown, or a device that doesn't let its volume be set
                self.duck_orig = vol
            self.duck_gen += 1
            gen, orig = self.duck_gen, self.duck_orig

        def run():
            sp.set_volume(max(1, round(orig * level)))
            time.sleep(hold)
            with self.duck_lock:
                if gen != self.duck_gen:
                    return   # a newer moment brings it back later
            sp.set_volume(round(orig * (1 + level) / 2))   # back in two steps: up, not a jump
            time.sleep(0.4)
            with self.duck_lock:   # a new moment in between still knows the volume from before
                if gen != self.duck_gen:
                    return
            sp.set_volume(orig)
            with self.duck_lock:
                if gen == self.duck_gen:
                    self.duck_orig = None
        threading.Thread(target=run, daemon=True, name="hub-duck").start()

    def _moment(self, ny):
        """A moment for the lights to flash: a bingo, the winner of the evening, midnight, a new notice. "" otherwise."""
        t, p = time.time(), self.party
        if self.sur.active() and self.now_ms() >= self.sur.now["at"] + sp_surprise.SONG_S * 1000:
            return f"surprise{self.sur.now['at']}"
        show = p.bingo and p.bingo.get("show")
        if show and t < show["until"]:
            return f"bingo{show['until']}"
        if t < p.winner_until:
            return f"winner{p.winner_until}"
        if ny and 0 <= self.now_ms() - ny["at"] < 15000:
            return f"ny{ny['at'] if ny.get('demo') else ny['year']}"   # the real midnight flashes again after a preview
        n = self.notice
        if n and t - n.get("at", 0) < 15:   # only just sent: blink once for it, not again after a bingo
            return f"notice-{n['style']}-{n['id']}"
        return ""

    # ---------- updates on a Linux server or in Proxmox ----------
    # server/install.sh installs the updater (root) and a systemd path unit that starts it when the Hub drops a file
    # in its data folder: the Hub itself runs as a user without rights and can't install anything.
    UPDATE_PATH_UNITS = [pathlib.Path(f"/etc/systemd/system/{n}-update.path") for n in ("feestdisplay", "spotiparty")]
    RELEASES = "https://api.github.com/repos/CodeAura/FeestDisplay/releases/latest"

    def version(self):
        try:
            return json.loads((self.static_dir / "whats_new.json").read_text("utf-8")).get("version", "")
        except (OSError, ValueError):
            return ""

    def _latest(self):
        """The newest release on GitHub, asked at most every 30 minutes (in the background: the dashboard never waits)."""
        t = time.time()
        if t - self._latest_at < 1800:
            return self._latest_tag
        self._latest_at = t

        def ask():
            try:
                req = urllib.request.Request(self.RELEASES, headers={"Accept": "application/vnd.github+json",
                                                                     "User-Agent": "FeestDisplay-Hub"})
                with urllib.request.urlopen(req, timeout=8) as r:
                    self._latest_tag = str(json.load(r).get("tag_name", "")).lstrip("v")
            except (OSError, ValueError):
                self._latest_at = t - 1500   # try again in 5 minutes
        threading.Thread(target=ask, daemon=True, name="hub-latest").start()
        return self._latest_tag

    def updater(self):
        """Is something watching update-now? The systemd path unit (server/install.sh, pi/install.sh, Proxmox) or the Docker
        updater container (SPOTIPARTY_UPDATES=1 in server/docker-compose.yml)."""
        return any(p.exists() for p in self.UPDATE_PATH_UNITS) or os.environ.get("SPOTIPARTY_UPDATES") == "1"

    def update_state(self):
        if not self.updater():
            return {"server": False, "ready": self.ready_update}
        try:
            status = json.loads((self.data_dir / "update-status.json").read_text("utf-8"))
        except (OSError, ValueError):
            status = {}
        return {"server": True, "version": self.version(), "latest": self._latest(), "status": status,
                "asked": (self.data_dir / "update-now").exists()}

    # ---------- admin ----------
    def waiting(self):
        """What waits for the host, ready to show as notifications: the Android app asks for this every 5 seconds.
        Small, and it doesn't count as an open dashboard."""
        with self.lock:
            yes = "Straks" if self.dj.on else "In de wachtrij"
            reqs = [{"kind": "request", "id": r["id"], "title": f"{r['name']} vraagt een nummer aan",
                     "text": f"{r['title']} van {r['artist']}" if r["artist"] else r["title"], "yes": yes, "no": "Nee"}
                    for r in self.party.reqs if r["state"] == "wait"]
            msgs = [{"kind": "message", "id": m["id"], "title": f"{m['name']} stuurt een " + ("foto" if m.get("photo") else "bericht"),
                     "text": sp_rules.plain(m["text"]), "photo": m.get("photo", ""), "yes": "Op het scherm", "no": "Weg"} for m in self.party.msgs]
            # Apart from the items: an app from before 5.11.2 would want buttons for these.
            screens = [{"id": k, "name": self.cfg["names"].get(k) or s["name"], "online": time.time() - s["seen"] < ONLINE_S}
                       for k, s in self.screens.items()]
            dj = self.cfg.get("dj_name") or "De DJ"
            djs = [{"kind": "dj", "id": m["id"], "urgent": m["urgent"], "title": f"Dringend: {dj} heeft je nodig" if m["urgent"] else f"{dj} stuurt je een bericht",
                    "text": sp_rules.plain(m["text"]), "yes": "Oké", "no": "Nu niet", "reply": True} for m in self.party.dj_msgs if not m["answer"]]
            # For the app's widget, and "busy": a round is on the screens, so what isn't urgent can wait a moment.
            song = (self.dj.now() if self.dj.on else self.src.player) or {}
            now = {"title": song.get("title", ""), "artist": song.get("artist", ""), "playing": bool(song.get("playing"))}
            calls = [{"kind": "bar-call", "id": c["id"], "urgent": True, "title": f"De {c['who']} heeft iemand nodig", "text": c["text"], "yes": "Ik kom", "no": "Nu niet"} for c in self.party.bar_wanted()]
            return {"items": djs + calls + reqs + msgs, "screens": screens, "busy": self.party.round_on(), "now": now, "dj": self.dj.live,   # someone else has the music: no buttons for it
                    
                    "brk": bool(self.brk), "wifi_big": self.wifi_big > self.now_ms()}

    def admin_state(self):
        with self.lock:
            self._expire()
            t = time.time()
            screens = [{"id": k, "name": self.cfg["names"].get(k) or s["name"], "named": bool(self.cfg["names"].get(k)) or s["name"] not in GENERIC_SCREEN_NAMES,
                        "kind": s["kind"], "ip": s["ip"],
                        "online": t - s["seen"] < ONLINE_S, "ago": int(t - s["seen"]), "song": s["song"],
                        "ctl": s.get("ctl", False), "playing": s.get("playing", False), "res": s.get("res", ""),
                        "ph": s.get("ph", ""), "src": self.cfg.get("src_screens", {}).get(k, ""),
                        "src_err": getattr(self.extra.get(self.own_kind(k)), "player_err", "") if self.own_kind(k) else "",
                        "lite": self.cfg.get("lite", {}).get(k, s.get("lite") == "1") if s.get("lite") else None, "welcome": web_level(s.get("v", "")) >= 4,
                        "wifi_big": web_level(s.get("v", "")) >= 5}
                       for k, s in sorted(self.screens.items(), key=lambda kv: kv[1]["name"].lower())]
            brk = {k: v for k, v in self.brk.items() if k != "paused"} if self.brk else None
            sp = self.spotify
            spotify = {"linked": sp.linked(), "client": self.cfg.get("sp_client", ""), "redirect": sp.redirect,
                       "relay": sp.RELAY,
                       "player": sp.player, "error": sp.player_err or self._loop_error(), "accounts": sp.accounts()}
            return {"now": self.now_ms(), "name": self.cfg["name"], "host": self.cfg.get("host", ""), "spotify": spotify,
                    "dj": {**self.dj.admin(), "page": self.dj_url()},
                    "pin_chosen": bool(self.cfg.get("pin_chosen")),
                    "surprise": self.sur.admin_state(), "ny_demo": self._demo_on(), "party": self.party.admin(), "decor_now": self.decor(), "lights": {**self.lights.admin(), "yaml": self.ha_yaml()}, "guest": self.guest_url(), "jam": self.jam, "jam_note": self.jam_note,
                    "notice": self.notice, "brk": brk, "wifi": self.cfg["wifi"],
                    "wifi_big": self.wifi_big if self.wifi_big > self.now_ms() else 0, "screens": [x for x in screens if x["ago"] < GONE_S], "had_screens": bool(screens),
                    "end": {k: v for k, v in self.end.items() if k != "paused"} if self.end else None,
                    "end_cfg": {"profile": self.cfg.get("end_profile", "rustig"), "delay": self.cfg.get("end_delay", 10),
                                "at": self.cfg.get("end_at", ""),
                                "pause_last": self.cfg.get("pause_last", "now"),
                                "pause_in": self.cfg.get("pause_in", 15)}, "end_due": self.end_due(),
                    "photos": len(self.album), "update": self.update_state(),
                    "maker_notice": sp_notice.notice.get(self.version(), "hub"),   # not "notice": that is what is on the screens
                    "urls": [f"http://{a}:{self.port}/" for a in lan_addresses()]}

    # ---------- Home Assistant controls the Hub ----------
    # What a rest_command may do: only things that show or play something, no settings, no accounts, no PIN. Each one
    # is the dashboard's own action. {name: (action, body)}; a game's name is in sp_party's HA_GAMES.
    HA_DO = {
        "welkomstshow": ("party", {"welcome_play": True}), "rad_draaien": ("rad", {}), "pubquiz_vraag": ("trivia", {}),
        "nooit_vraag": ("nooit", {}), "volgende_speler": ("wod", {}),
        "volgende_tekenaar": ("tek", {}), "tussenstand": ("winner", {"kind": "stand"}),
        "winnaar": ("winner", {"kind": "winner"}), "melding": ("notice", {}), "melding_weg": ("notice-clear", {}),
        "pauze": ("break", {"minutes": 10}), "pauze_stoppen": ("break-clear", {}), "volgend_nummer": ("media", {"cmd": "next"}),
        "muziek_pauze": ("media", {"cmd": "pause"}), "muziek_aan": ("media", {"cmd": "play"}), "versiering": ("party", {}),
    }
    HA_NEEDS = {"rad_draaien": "rad", "pubquiz_vraag": "trivia", "nooit_vraag": "nooit", "volgende_speler": "wod",
                "volgende_tekenaar": "tek"}
    HA_FIELDS = {"melding": ("text", "style", "seconds"), "pauze": ("minutes", "title"), "pubquiz_vraag": ("text",),
                 "nooit_vraag": ("text",), "versiering": ("decor",)}

    def ha_ok(self, key):
        return secrets.compare_digest(str(key).encode(), self.cfg["ha_key"].encode())

    def ha_do(self, what, body):
        """One thing from HA_DO, or a game on or off (spel_aan, spel_uit with "game")."""
        b = body if isinstance(body, dict) else {}
        if what in ("spel_aan", "spel_uit"):
            game = next((g for g, name in self.party.HA_GAMES.items() if name == b.get("game")), None)
            if not game:
                return 400, {"error": "Onbekend spel. Kies uit: " + ", ".join(
                    n for g, n in self.party.HA_GAMES.items() if (g != "race" or sp_race.season()) and (g != "pijl" or sp_pijl.season())) + "."}
            code, out = self.admin(game, {"on": what == "spel_aan"})
        elif what in self.HA_DO:
            action, fixed = self.HA_DO[what]
            if what == "versiering" and b.get("decor") not in DECORS:
                return 400, {"error": "Onbekende versiering. Kies uit: " + ", ".join(DECORS) + "."}
            game = self.HA_NEEDS.get(what)
            if game and game not in self.party.games_on():   # the button also starts the game
                self.admin(game, {"on": True})
                if game in ("trivia", "nooit") and not b.get("text"):
                    return 200, {"ok": True}   # switched on, it asks its first question by itself
            code, out = self.admin(action, {**fixed, **{k: b[k] for k in self.HA_FIELDS.get(what, ()) if k in b}})
        else:
            return 404, {"error": "Onbekend. Kies uit: spel_aan, spel_uit, " + ", ".join(self.HA_DO) + "."}
        return code, ({"ok": True} if code == 200 else out)   # never the dashboard's state: this key may not read it

    def ha_yaml(self):
        """For the dashboard: what goes in Home Assistant's configuration.yaml, with this Hub's address and key."""
        return (f"rest_command:\n  feestdisplay:\n    url: \"http://{lan_addresses()[0]}:{self.port}/api/ha/{{{{ doe }}}}\"\n"
                f"    method: post\n    content_type: application/json\n    headers:\n      X-FeestDisplay-Key: \"{self.cfg['ha_key']}\"\n"
                "    payload: \"{{ (data | default({})) | to_json }}\"\n")

    def admin(self, action, body):
        b = body if isinstance(body, dict) else {}
        if self.dj.kind in sp_dj.SITES and (action == "media" or action in ("requests", "next") and b.get("on")
                                            or action == "party" and b.get("vote_on")):
            return 400, {"error": f"Dat kan niet met {self.dj.device}: de Hub volgt die muziek, maar bedient hem niet."}
        self.admin_seen = time.time()
        # A new Jam link is tried first (a network call, so outside the lock).
        if action == "jam":
            jam = str(b.get("jam", "")).strip()
            if jam and is_spotify_link(jam) and jam_valid(jam) is False:
                return 400, {"error": "Die Jam-link werkt niet (meer). Start een nieuwe Jam in Spotify en kopieer de nieuwe link."}
        # The account's music: network calls, so outside the lock.
        try:
            if action == "source":
                err = self.set_source(b)
                return (400, {"error": err}) if err else (200, {"dj": self.dj.admin()})
            if action == "surprise":
                return self.sur.admin(b)
            if action == "dj-link":   # a new link: the old one stops working
                with self.lock:
                    self.cfg["dj_key"] = secrets.token_urlsafe(12)
                    self._save()
                return 200, {"page": self.dj_url()}
            if action == "spotify-login":
                client = str(b.get("client", "")).strip()
                if not (len(client) == 32 and all(c in "0123456789abcdefABCDEF" for c in client)):
                    return 400, {"error": "Dat lijkt geen Client ID (32 tekens, cijfers en a-f)."}
                # Opened from another device (a phone, a Hub on a server): back to this address via the website.
                hub = str(b.get("hub", "")).rstrip("/")
                local = urllib.parse.urlsplit(hub).hostname in ("127.0.0.1", "localhost", "::1")
                ok = re.fullmatch(r"http://[A-Za-z0-9.-]+:\d{2,5}", hub) and not local
                return 200, {"url": self.spotify.login_url(client, hub if ok else "")}
            if action == "spotify-code":
                self.spotify.finish(str(b.get("url", "")))
                self.spotify.refresh()
                return 200, {}
            if action == "spotify-unlink":
                with self.lock:
                    key = str(b.get("key", ""))
                    if key:
                        self.spotify.remove(key)
                    else:
                        self.spotify.unlink()
                return 200, {}
            if action == "spotify-use":
                with self.lock:
                    self.spotify.use(str(b.get("key", "")))
                self._jam_check()
                self.spotify.refresh(with_queue=True)
                return 200, {}
            if action == "playlists":
                return 200, {"playlists": self.spotify.playlists()}
            if action == "pool":
                name, tracks = self.spotify.playlist(str(b.get("playlist", "")))
                if not tracks:
                    return 400, {"error": "Die afspeellijst heeft geen nummers die de Hub kan gebruiken."}
                with self.lock:
                    self.party.set_pool(name, tracks)
                    pid = sp_spotify.playlist_id(str(b.get("playlist", "")))
                    self.cfg["pool_url"] = f"https://open.spotify.com/playlist/{pid}" if pid else ""   # the thank-you screen's QR
                    self._save()
                    return 200, self.party.admin()
            if action == "request":
                if not self._request_answer(str(b.get("id", "")), bool(b.get("ok"))):
                    return 404, {"error": "Dat verzoek is er niet meer."}
                with self.lock:
                    return 200, self.party.admin()
            if action == "media":
                cmd, vol = str(b.get("cmd", "")), b.get("vol")
                if cmd not in MEDIA_CMDS and (cmd != "volume" or type(vol) is not int or not 0 <= vol <= 100):
                    return 400, {"error": "Onbekende opdracht."}
                if self.dj.on:
                    return 400, {"error": "In DJ Mode bedient de DJ de muziek."}
                if cmd.startswith("volume"):
                    self.ny_ride = False   # the host sets it now: towards midnight the Hub leaves it alone from here on
                if cmd == "volume":
                    p = self.spotify.player or {}
                    if p.get("volume") is None:
                        return 400, {"error": "Dit apparaat laat zijn volume niet regelen."}
                    self.spotify.set_volume(vol)
                    p["volume"] = vol
                    return 200, {}
                self.spotify.control(cmd)
                return 200, {}
        except sp_spotify.SpotifyError as e:
            return 400, {"error": str(e)}
        # The party lights: Home Assistant is called outside the lock.
        if action == "ha-test":   # the dashboard's "Test sturen": one event, also with events off
            with self.lock:
                self.lights.configure(b)
            if not self.lights.c["url"] or not self.lights.c["token"]:
                return 400, {"error": "Vul eerst het adres van Home Assistant en een token in."}
            self.lights.fire("test", {"hub": self.cfg["name"]}, test=True)
            return 200, {"lights": self.lights.admin()}
        if action in ("lights", "lights-fetch"):
            try:
                with self.lock:
                    self.lights.configure(b)
                if action == "lights-fetch":
                    self.lights.fetch()
                elif "on" in b:
                    self.lights.switch(bool(b["on"]))
                return 200, {"lights": self.lights.admin()}
            except (sp_lights.LightsError, ValueError) as e:
                return 400, {"error": str(e) if isinstance(e, sp_lights.LightsError) else "Ongeldige waarde."}
        targets = [str(x) for x in b.get("targets", []) if isinstance(x, str)][:200]
        with self.lock:
            if action == "pin":
                pin = str(b.get("pin", ""))
                problem = self.pin_problem(pin)
                if not problem and pin in (self.cfg.get("help_pin"), self.cfg.get("bar_pin")):
                    problem = f"Deze PIN is al van de {'hulppagina' if pin == self.cfg.get('help_pin') else 'barpagina'}. Kies een andere."
                if problem:
                    return 400, {"error": problem}
                self.cfg["pin"] = pin
                self.cfg["pin_chosen"] = True
                self._save()
                return 200, {}
            if action == "bar":
                why = self.party.bar_set(b)
                if why:
                    return 400, {"error": why}
                self._save()
                return 200, self.party.admin()
            if action == "bar-call":
                return (200, self.party.admin()) if self.party.bar_coming(str(b.get("id", "")), sp_hosts.host(self.cfg) or "De host", bool(b.get("ok"))) else (400, {"error": "Iemand was je voor."})
            if action in ("help-pin", "bar-pin"):   # for /hulp and /bar; "" switches that page off
                mine, other = ("help_pin", "bar_pin") if action == "help-pin" else ("bar_pin", "help_pin")
                pin = str(b.get("pin") or "").strip()
                problem = self.pin_problem(pin) if pin else ""
                if not problem and pin and pin == self.cfg.get("pin"):
                    problem = "Neem niet je eigen PIN: daarmee kan iemand in dit dashboard."
                if not problem and pin and pin == self.cfg.get(other):
                    problem = f"Deze pincode is al van de {'barpagina' if other == 'bar_pin' else 'hulppagina'}. Kies een andere."
                if problem:
                    return 400, {"error": problem}
                self.cfg[mine] = pin
                self._save()
                return 200, self.party.admin()
            if action == "pin-keep":   # "Huidige PIN houden": don't ask again
                self.cfg["pin_chosen"] = True
                self._save()
                return 200, {}
            if action == "name":
                self.cfg["name"] = str(b.get("name", "")).strip()[:40] or self.cfg["name"]
                if "host" in b:   # who throws the party: guests see "Feest bij <host>" (empty: the Hub's name)
                    self.cfg["host"] = str(b.get("host", "")).strip()[:40]
                self._save()
                return 200, {}
            if action == "cohosts":
                why = sp_hosts.update(self.cfg, b)
                if why:
                    return 400, {"error": why}
                self._save()
                return 200, self.party.admin()
            if action == "claim":   # is this phone really the host or that helper?
                why = self.party.claim_answer(str(b.get("id", "")), bool(b.get("ok")))
                if why:
                    return 400, {"error": why}
                self._save()
                return 200, self.party.admin()
            if action == "guest" and "check" in b:
                self.cfg["names_check"] = bool(b["check"])
                self._save()
                return 200, self.party.admin()
            if action == "guest":
                why = self.party.guest_set(b)
                if why:
                    return 400, {"error": why}
                self._save()
                return 200, self.party.admin()
            if action == "screen":
                sid, name = str(b.get("id", "")), str(b.get("name", "")).strip()[:60]
                if b.get("forget"):
                    self.screens.pop(sid, None)
                    self.cfg["names"].pop(sid, None)
                    self.cfg.get("lite", {}).pop(sid, None)
                    self.cfg.get("src_screens", {}).pop(sid, None)
                elif "lite" in b:   # the light mode on this screen, on or off
                    if sid not in self.screens:
                        return 404, {"error": "Dat scherm is er niet meer."}
                    self.cfg.setdefault("lite", {})[sid] = bool(b["lite"])
                elif name:
                    self.cfg["names"][sid] = name
                else:
                    self.cfg["names"].pop(sid, None)
                self._save()
                return 200, {}
            if action == "party":
                if "upnext" in b:
                    self.cfg["upnext"] = max(0, min(3, int(b["upnext"])))
                if "lyrics_on" in b:
                    self.cfg["lyrics_on"] = bool(b["lyrics_on"])
                if "clean" in b:
                    self.cfg["clean"] = bool(b["clean"])
                for k in ("sound_on", "sound_loud", "sound_follow", "duck_on", "tap_on", "yearclock", "miles_on", "rockets", "fire_on", "fire_sound", "fire_socks", "fire_logs", "fire_full"):
                    if k in b:
                        self.cfg[k] = bool(b[k])
                if "sound_vol" in b:
                    self.cfg["sound_vol"] = max(0, min(100, int(b["sound_vol"])))
                if "sound_screen" in b:
                    self.cfg["sound_screen"] = str(b["sound_screen"] or "")[:64]
                if "nine_on" in b:
                    self.cfg["nine_on"] = bool(b["nine_on"])
                if "reveal_on" in b:
                    self.cfg["reveal_on"] = bool(b["reveal_on"])
                # The welcome show: the host's own line, the house rules, and whether the first guests start it
                if "welcome_text" in b:
                    self.cfg["welcome_text"] = " ".join(str(b["welcome_text"] or "").split())[:120]
                if "house_rules" in b:
                    old, new = sp_rules.clean(self.cfg.get("house_rules")), sp_rules.clean(b["house_rules"])
                    sp_rules.just_set(old, new, self.cfg.setdefault("rules_shown", {}), time.localtime(), time.time())
                    self.cfg["house_rules"] = new
                if "welcome_auto" in b:
                    self.cfg["welcome_auto"] = bool(b["welcome_auto"])
                if "welcome_every" in b:   # minutes, per 10 minutes: 0 (off) to 3 hours
                    m = int(b["welcome_every"] or 0)
                    self.cfg["welcome_every"] = m if m in range(0, 181, 10) else 0
                if b.get("welcome_play"):
                    if self._countdown():
                        return 400, {"error": "Het aftellen naar het nieuwe jaar gaat nu voor. De welkomstshow kan daarna weer."}
                    self.welcome_at = self.now_ms()
                if "karaoke" in b:
                    self.cfg["karaoke"] = bool(b["karaoke"])
                if "lyric_delay" in b:
                    self.cfg["lyric_delay"] = max(-3000, min(5000, int(b["lyric_delay"])))
                if "vote_on" in b:
                    self.cfg["vote_on"] = bool(b["vote_on"])   # in DJ Mode the DJ page shows the votes
                if "vote_needed" in b:
                    self.cfg["vote_needed"] = max(0, min(50, int(b["vote_needed"])))   # 0: automatic
                if b.get("decor") in DECORS:
                    self.cfg["decor"] = b["decor"]
                self._save()
                return 200, self.party.admin()
            if action == "quiz":
                self.party.set_quiz(bool(b.get("on")))
                if b.get("on") and self.src.player and self.src.player.get("id"):
                    self.party.song = ""   # start the first round on the song playing now
                    p = self.src.player
                    self.party.on_song(p["id"], p.get("title", ""), p.get("artist", ""), p.get("year", 0))
                return 200, self.party.admin()
            if action == "game-auto":   # "Volgende ronde", for every game: 0, -1 (right after the last) or minutes
                if b.get("game") not in self.party.AUTO_GAMES:
                    return 400, {"error": "Dat spel ken ik niet."}
                self.party.set_auto(b["game"], b.get("mins"))
                self._save()
                return 200, self.party.admin()
            if action == "pilot":   # Automodus: on, level, games, rounds, endless, now (don't wait), rest (minutes of quiet)
                pa = self.party
                pa.pilot_choose(b.get("games"), b.get("level"), b.get("rounds"), b.get("endless"))
                if b.get("enough"):   # stop this game, the next one after the usual rest
                    pa.pilot_enough()
                if "on" in b:
                    pa.pilot_set(bool(b["on"]))
                if b.get("now") and (err := pa.pilot_now()):
                    return 400, {"error": err}
                if b.get("rest"):
                    pa.pilot_rest(int(b["rest"]))
                self._save()
                return 200, pa.admin()
            if action == "host-plays":   # "Ik speel mee": the Hub judges, and the dashboard gives nothing away
                self.cfg["host_plays"] = bool(b.get("on"))
                self._save()
                return 200, self.party.admin()
            if action in ("year", "buzz"):   # "Raad het jaar", "Snelle ronde": the first round on the song playing now
                p = self.src.player if self.src.player and self.src.player.get("id") else {}
                if action == "year":
                    self.party.set_year(bool(b.get("on")), p.get("title", ""), p.get("year", 0))
                else:
                    self.party.set_buzz(bool(b.get("on")), p.get("title", ""))
                return 200, self.party.admin()
            if action == "rad":     # Rad van fortuin: on/off, del (a rule's id, "" for all), or spin
                if "on" in b:
                    self.party.set_rad(bool(b.get("on")))
                elif "auto" in b:
                    self.party.set_rad_auto(b.get("auto"))
                    self._save()
                elif "del" in b:
                    self.party.rad_rule_del(str(b.get("del", "")))
                elif err := self.party.rad_spin():
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "rad-own":   # Rad van fortuin, the host's own fields: add (label, what), del (its id), or only
                if "only" in b:
                    self.cfg["rad_own_only"] = bool(b.get("only"))
                elif "del" in b:
                    if not self.party.rad_own_del(str(b.get("del", ""))):
                        return 404, {"error": "Die staat er niet meer op."}
                elif err := self.party.rad_own_add(str(b.get("label", "")), str(b.get("what", ""))):
                    return 400, {"error": err}
                self._save()
                return 200, self.party.admin()
            if action == "trivia-own":   # the host's own PubQuiz question (q, right, wrong: 3): add, or del (its id)
                if "del" in b:
                    if not self.party.trivia_own_del(str(b.get("del", ""))):
                        return 404, {"error": "Die staat er niet meer in."}
                elif err := self.party.trivia_own_add(str(b.get("q", "")), str(b.get("right", "")), b.get("wrong")):
                    return 400, {"error": err}
                self._save()
                return 200, self.party.admin()
            if action == "wod-own":   # the host's own question or dare for "Waarheid of durven": add, or del (its id)
                if "del" in b:
                    if not self.party.wod_own_del(str(b.get("del", ""))):
                        return 404, {"error": "Die staat er niet meer in."}
                elif err := self.party.wod_own_add(str(b.get("kind", "")), str(b.get("text", ""))):
                    return 400, {"error": err}
                self._save()
                return 200, self.party.admin()
            if action == "spicy":   # "Pittig (18+)": the spicy questions and dares come along
                self.cfg["spicy"] = bool(b.get("on"))
                self._save()
                return 200, self.party.admin()
            if action == "nooit":   # "Ik heb nog nooit…": on/off; with on, ask (a question: the host's own or the list's)
                if "on" in b:
                    self.party.set_nooit(bool(b.get("on")))
                elif "auto" in b:
                    self.party.set_auto("nooit", b.get("auto"))
                    self._save()
                elif err := self.party.nooit_ask(str(b.get("text", ""))):
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "trivia":  # PubQuiz: on/off, auto, or ask (a question: the host's own or the list's)
                if "on" in b:
                    self.party.set_trivia(bool(b.get("on")))
                elif "auto" in b:
                    self.party.set_auto("trivia", b.get("auto"))
                    self._save()
                elif err := self.party.trivia_ask(str(b.get("text", ""))):
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "wod":     # "Waarheid of durven": on/off, pick (the next player), or verdict (done or skipped)
                if "on" in b:
                    self.party.set_wod(bool(b.get("on")))
                elif "auto" in b:
                    self.party.set_auto("wod", b.get("auto"))
                    self._save()
                elif "ok" in b:
                    if not self.party.wod_verdict(bool(b.get("ok"))):
                        return 404, {"error": "Er is nu niemand bezig met een opdracht."}
                elif err := self.party.wod_pick():
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "tek":     # Tekenen en raden: on/off, auto, stop (this drawing), or the next one to draw
                if "on" in b:
                    self.party.set_tek(bool(b.get("on")))
                elif "auto" in b:
                    self.party.set_auto("tek", b.get("auto"))
                    self._save()
                elif "stop" in b:
                    if not self.party.tek_stop():
                        return 404, {"error": "Er is nu niemand aan het tekenen."}
                elif err := self.party.tek_pick():
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "race":    # the Pakjesrace (only with Christmas): on/off, the prize, or start a race
                if "prize" in b:
                    self.party.race_prize(b["prize"])
                    self._save()
                    return 200, self.party.admin()
                if err := self.party.set_race(bool(b["on"])) if "on" in b else self.party.race_start():
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "pijl":    # Vuurpijl op scherp (only with New Year): on/off, or launch one
                if err := self.party.set_pijl(bool(b["on"])) if "on" in b else self.party.pijl_start():
                    return 400, {"error": err}
                return 200, self.party.admin()
            if action == "buzz-verdict":
                if not self.party.buzz_verdict(bool(b.get("ok"))):
                    return 404, {"error": "Er drukte niemand op de buzzer."}
                return 200, self.party.admin()
            if action == "quiz-reset" or action == "new-party":
                self.party.new_party()
                return 200, self.party.admin()
            if action == "update":
                if not self.updater():
                    return 400, {"error": "Deze Hub werkt zichzelf bij (de app), of draait in Docker: zie de handleiding."}
                (self.data_dir / "update-now").write_text(str(int(time.time())), "utf-8")   # systemd starts the updater
                return 200, {"update": self.update_state()}
            if action == "winner":
                if not self.party.show_winner(str(b.get("kind", "winner"))):
                    return 400, {"error": "Er zijn nog geen punten: speel eerst een spel."}
                return 200, self.party.admin()
            if action == "messages":
                if "auto" in b:
                    self.cfg["msg_auto"] = bool(b["auto"])
                if "on" in b:
                    self.party.set_messages(bool(b.get("on")))
                if "emo" in b:
                    self.cfg["emo_on"] = bool(b["emo"])
                if "photos" in b:
                    self.cfg["photos_on"] = bool(b["photos"])
                if "album_day" in b:   # "" is every day
                    day = str(b["album_day"])
                    self.cfg["album_day"] = day if re.fullmatch(r"\d{4}-\d{2}-\d{2}", day) else ""
                if b.get("album_show") in ("off", "pause"):
                    self.cfg["album_show"] = b["album_show"]
                if "album_now" in b:
                    on = bool(b["album_now"])
                    if on and not self.cfg.get("photos_on", True):
                        return 400, {"error": "Foto's staan uit. Zet eerst \"Gasten mogen een foto meesturen\" aan."}
                    if on and self.end_busy():
                        return 400, {"error": "Afsluiten of de Party Break loopt. Daarna kan de slideshow weer aan."}
                    if on and not self.album:
                        return 400, {"error": "Er staan nog geen foto's in het album. Voeg er een toe of laat gasten er een sturen."}
                    self.cfg["album_now"] = on
                self._save()
                return 200, self.party.admin()
            if action == "requests":
                if "on" in b:
                    self.party.set_requests(bool(b["on"]))
                for k in ("auto", "clean", "refuse"):
                    if k in b:
                        self.cfg["req_" + k] = bool(b[k])
                if "max" in b:
                    self.cfg["req_max"] = max(0, min(10, int(b["max"] or 0)))
                if b.get("theme") in sp_party.sp_wish.THEMES:
                    self.cfg["req_theme"] = b["theme"]
                self._save()
                return 200, self.party.admin()
            if action == "message":
                if not self.party.approve(str(b.get("id", "")), bool(b.get("ok"))):
                    return 404, {"error": "Dat bericht is er niet meer."}
                return 200, self.party.admin()
            if action == "dj":
                if not self.party.dj_answer(str(b.get("id", "")), bool(b.get("ok")), str(b.get("text", ""))):
                    return 404, {"error": "Dat bericht is er niet meer."}
                return 200, self.party.admin()
            if action == "photo-delete":
                self.delete_photo(str(b.get("id", "")))
                return 200, {"album": self.album}
            if action == "host-msg":
                # The host's own message, without a photo: no approval, straight into the queue for the screens.
                text = sp_party.clean_lines(b.get("text", ""), sp_party.MSG_MAX)
                if not text:
                    return 400, {"error": "Typ eerst een bericht."}
                wait = len(self.party.shown) + (1 if self.party.msg_now else 0)
                name = f"{self.cfg.get('host') or self.cfg.get('name') or 'FeestDisplay'} (Host)"
                self.party.shown.append({"id": secrets.token_hex(4), "voter": "host", "name": name, "text": text, "photo": ""})
                return 200, {"ok": True, "wait": wait}
            if action == "photo-add":
                # The host's own photo (from the dashboard, already cut to 4:3 there): straight into the album, and
                # onto the screens as an approved message, after the ones already waiting.
                if len(self.album) >= self.ALBUM_MAX:
                    return 400, {"error": "Het fotoalbum is vol. Verwijder eerst een paar foto's."}
                pid = self.save_photo(str(b.get("photo", "")))
                if not pid:
                    return 400, {"error": "Die foto lukte niet. Probeer een andere."}
                text = sp_party.clean_lines(b.get("text", ""), sp_party.MSG_MAX)
                # The host's name if set ("Mike (Host)"), else the hub's name ("Woonkamer-pc (Host)"). Not in notices.
                name = f"{self.cfg.get('host') or self.cfg.get('name') or 'FeestDisplay'} (Host)"
                self.album.insert(0, {"id": pid, "voter": "", "name": name, "text": text, "at": int(time.time())})
                self._save_album()
                wait = len(self.party.shown) + (1 if self.party.msg_now else 0)
                self.party.shown.append({"id": secrets.token_hex(4), "voter": "host", "name": name, "text": text, "photo": pid})
                return 200, {"ok": True, "photos": len(self.album), "wait": wait}
            if action == "next":
                why = "Stemmen kan niet in DJ Mode: de DJ kiest de nummers." if self.dj.on and b.get("on") else \
                    self.party.set_next(bool(b.get("on")))
                if why:
                    return 400, {"error": why}
                return 200, self.party.admin()
            if action == "bingo":
                why = self.party.set_bingo(bool(b.get("on")))
                if why:
                    return 400, {"error": why}
                return 200, self.party.admin()
            if action == "jam":
                jam = str(b.get("jam", "")).strip()
                if jam and not is_spotify_link(jam):
                    return 400, {"error": "Dat is geen Spotify-link. Kopieer de uitnodiging van je Jam (https://spotify.link/…)."}
                act = self.spotify.active()
                self._set_jam(jam, act["key"] if act else None)
                return 200, {"jam": jam}
            if action == "ny-demo":
                err = self.ny_demo_set(bool(b.get("on")))
                return (400, {"error": err}) if err else (200, {"on": self._demo_on()})
            if action == "notice":
                text = str(b.get("text", "")).strip()[:280]
                if not text:
                    return 400, {"error": "Typ eerst een bericht."}
                secs = max(0, min(int(b.get("seconds", 30) or 0), 24 * 3600))
                style = b.get("style") if b.get("style") in ("info", "party", "alert") else "info"
                self.notice = {"id": secrets.token_hex(4), "text": text, "style": style, "secs": secs,
                               "until": self.now_ms() + secs * 1000 if secs else 0, "targets": targets, "at": time.time()}
                return 200, {}
            if action == "ha-key":   # a new key: the rest_command with the old one stops working
                self.cfg["ha_key"] = secrets.token_urlsafe(18)
                self._save()
                return 200, {"yaml": self.ha_yaml()}
            if action == "sound-test":
                name = str(b.get("name", "ding"))   # which sound: the screen reads it after the ":"
                self.sound_test = {"id": secrets.token_hex(4) + ":" + (name if name.isalpha() and len(name) < 12 else "ding"),
                                   "at": time.time()}
                return 200, {}
            if action == "rule-show":   # a house rule on the screens right now
                rule = next((r for r in sp_rules.clean(self.cfg.get("house_rules")) if r["id"] == str(b.get("id", ""))), None)
                if not rule:
                    return 404, {"error": "Deze regel bestaat niet meer. Ververs de pagina."}
                self._show_rule(rule)
                return 200, {}
            if action == "notice-clear":
                self.notice = None
                return 200, {}
            if action == "break":
                mins = float(b.get("minutes", 0) or 0)
                if not 0 < mins <= 240:
                    return 400, {"error": "Kies 1 tot 240 minuten."}
                if self.brk and self.brk.get("music") and not self.brk.get("resumed"):
                    self._enqueue(self.brk["paused"], "play")   # a new break replaces a running one
                    if self.brk.get("acct") and not (b.get("music", True) and self.acct()):
                        self._account("play")
                music = bool(b.get("music", True))
                acct = music and self.acct()
                paused = self._resolve(targets) if music and not acct else []
                self.brk = {"id": secrets.token_hex(4), "title": str(b.get("title", "")).strip()[:60] or "Pauze",
                            "minutes": mins, "until": self.now_ms() + int(mins * 60000), "targets": targets,
                            "music": music, "paused": paused, "resumed": False, "acct": acct}
                if acct:
                    self._account("pause")
                self._enqueue(paused, "pause")
                return 200, {"paused": len(paused) + (1 if acct else 0), "account": acct}
            if action == "break-extend":
                if self.brk:
                    self.brk["until"] = max(self.brk["until"], self.now_ms()) + int(float(b.get("minutes", 5)) * 60000)
                    if self.brk.get("resumed"):   # extended after it ran out: pause the music again
                        self.brk["resumed"] = False
                        if self.brk.get("music"):
                            self._enqueue(self.brk["paused"], "pause")
                            if self.brk.get("acct"):
                                self._account("pause")
                return 200, {}
            if action == "break-clear":
                if self.brk and self.brk.get("music") and not self.brk.get("resumed"):
                    self._enqueue(self.brk["paused"], "play")
                    if self.brk.get("acct"):
                        self._account("play")
                self.brk = None
                return 200, {}
            if action == "end-settings":
                if b.get("profile") in ("rustig", "direct"):
                    self.cfg["end_profile"] = b["profile"]
                if "delay" in b:
                    self.cfg["end_delay"] = max(0, min(120, int(b["delay"])))
                if "at" in b:
                    at = str(b["at"]).strip()
                    if at and not (re.fullmatch(r"\d{2}:\d{2}", at) and int(at[:2]) < 24 and int(at[3:]) < 60):
                        return 400, {"error": "Vul een tijd in als 01:00."}
                    self.cfg["end_at"] = at
                self._save()
                return 200, {}
            if action == "end-later":   # the end time's suggestion: not again tonight
                now = datetime.datetime.now()
                at = self.cfg.get("end_at", "00:00")
                t = now.replace(hour=int(at[:2]), minute=int(at[3:]), second=0, microsecond=0)
                self.end_dismissed = (t - datetime.timedelta(days=1) if t > now else t).isoformat(timespec="minutes")
                return 200, {}
            if action == "end":
                if self.end:
                    return 400, {"error": "Afsluiten of de Party Break loopt al. Stop die eerst."}
                why = self.end_start(b)
                if why:
                    return 400, {"error": why}
                return 200, {"phase": self.end["phase"]}
            if action == "end-now":   # the thank-you screen now, without waiting for the last song
                if self.end and self.end["phase"] not in ("thanks", "on"):
                    if self.end["phase"] == "vote":
                        self.party.next_on, self.party.next = False, None
                        self.end.pop("next_was", None)
                    self._thanks(self.end) if self.end["kind"] == "end" else self._pause_on(self.end)
                return 200, {}
            if action == "bigpause":
                if self.end:
                    return 400, {"error": "Afsluiten of de Party Break loopt al. Stop die eerst."}
                why = self.pause_start(b)
                if why:
                    return 400, {"error": why}
                return 200, {"phase": self.end["phase"]}
            if action == "bigpause-go":   # the host: now the last song before the Party Break
                e = self.end
                if not e or e["kind"] != "pause" or e["phase"] != "soon":
                    return 400, {"error": "Er wacht geen Party Break."}
                self._pause_last(e)
                return 200, {"phase": e["phase"]}
            if action == "bigpause-at":   # the host changes the Party Break's start time while it waits
                e = self.end
                if not e or e["kind"] != "pause" or e["phase"] != "soon":
                    return 400, {"error": "Er wacht geen Party Break op zijn begintijd."}
                until = self._next_time(str(b.get("start", "")).strip())
                if until is None:
                    return 400, {"error": "Vul de begintijd in als 21:30."}
                e["until"], e["set_at"] = until, time.time()   # the screens say so again, briefly
                return 200, {}
            if action == "end-clear":
                self.end_clear()
                return 200, {}
            if action == "wifi":
                sec = b.get("security") if b.get("security") in ("WPA", "WEP", "nopass") else "WPA"
                self.cfg["wifi"] = {"ssid": str(b.get("ssid", ""))[:32], "password": str(b.get("password", ""))[:63],
                                    "security": sec, "hidden": bool(b.get("hidden")), "show": bool(b.get("show"))}
                self._save()
                return 200, {"qr": wifi_qr(self.cfg["wifi"])}
            if action == "wifi-big":   # the guest wifi large on every screen, for five minutes or until the host takes it away
                if b.get("on") and not self.cfg["wifi"].get("ssid"):
                    return 400, {"error": "Vul eerst je wifi in bij Gasten, onder Gasten-wifi."}
                self.wifi_big = self.now_ms() + 300000 if b.get("on") else 0
                return 200, {}
            if action == "identify":
                self.ident[str(b.get("id", ""))] = self.now_ms() + 8000
                return 200, {}
        return 404, {"error": "onbekend"}

    def needs_pin(self):
        """First start of a server: no PIN chosen yet."""
        return not self.cfg.get("pin")

    @staticmethod
    def pin_problem(pin):
        """Why a PIN can't be used, or "" when it can."""
        if not (pin.isdigit() and 4 <= len(pin) <= 12):
            return "Een PIN is 4 tot 12 cijfers."
        if len(set(pin)) == 1 or pin in "01234567890123456789" or pin in "98765432109876543210":
            return "Kies een PIN die niet makkelijk te raden is (niet 0000 of 1234)."
        return ""

    def setup_allowed(self, ip):
        return self.setup_pin or self.setup_remote or ip in ("127.0.0.1", "::1") or ip.startswith("127.") or ip == "::ffff:127.0.0.1"

    def setup(self, pin, ip="127.0.0.1"):
        """Choose the first PIN. Only while there is none: after that it changes in the dashboard, with the PIN."""
        if not self.setup_allowed(ip):
            return 403, {"error": "Kies de PIN op de computer waar FeestDisplay draait: klik daar op Dashboard in het "
                                  "FeestDisplay-venster. Daarna kun je hier inloggen."}
        pin = str(pin or "")
        problem = self.pin_problem(pin)
        if problem:
            return 400, {"error": problem}
        with self.lock:
            if not self.needs_pin():
                return 409, {"error": "Er is al een PIN. Log in met die PIN."}
            self.cfg["pin"] = pin
            self.cfg["pin_chosen"] = True
            self._save()
        return 200, {}

    def pin_ok(self, pin, ip):
        return not self.needs_pin() and self._pin_try(pin, "pin", ip)

    def _pin_try(self, pin, which, ip):
        """which: "pin", "help_pin" or "bar_pin" in the settings. ip: who tries, for the lock after five wrong ones."""
        with self.lock:
            n, until = self.fails.get(ip, [0, 0])
            if until > time.time():
                return False
            if secrets.compare_digest(str(pin).encode(), self.cfg[which].encode()):
                self.fails.pop(ip, None)
                self.lockouts.pop(ip, None)
                return True
            # 5 wrong PINs: locked for a minute, then 2, 4, 8 ... up to an hour (a 4-digit PIN can't be tried through).
            n += 1
            rounds = self.lockouts.get(ip, 0)
            self.fails[ip] = [n, 0]
            if n >= 5:
                self.lockouts[ip] = rounds + 1
                self.fails[ip] = [0, time.time() + min(3600, 60 * 2 ** rounds)]
            return False

    # ---------- servers ----------
    def start(self):
        handler = functools.partial(HubHandler, self)
        self.httpd = HubServer(("0.0.0.0", self.port), handler)
        self.httpd.daemon_threads = True
        threading.Thread(target=self.httpd.serve_forever, daemon=True, name="hub-http").start()
        threading.Thread(target=self._spotify_loop, daemon=True, name="hub-spotify-now").start()
        self.found_on = True
        if not self._udp_open():
            print("FeestDisplay Hub: port 8771 is taken; trying again until screens can find this Hub.", file=sys.stderr)
        threading.Thread(target=self._discovery, daemon=True, name="hub-udp").start()
        return self

    def _udp_open(self) -> bool:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            s.bind(("0.0.0.0", DISCOVERY_PORT))
        except OSError:
            s.close()
            return False
        self.udp = s
        return True

    def _discovery(self):
        """Answers screens that look for a Hub, for as long as the Hub runs: a port that was still taken at the start (an
        update that lets go late) or an error from the network (Windows reports a screen that left) must not end it."""
        while self.found_on:
            u = self.udp
            if u is None:
                time.sleep(5)
                if self.found_on:
                    self._udp_open()
                continue
            try:
                data, addr = u.recvfrom(256)
            except OSError:
                time.sleep(0.2)
                continue
            if data.strip() == b"SPOTIPARTY_HUB?":
                reply = f"SPOTIPARTY_HUB {self.port} {self.cfg['name']}".encode()[:200]
                try:
                    u.sendto(reply, addr)
                except OSError:
                    pass

    def stop(self):
        self.dj.stop()
        for x in self.extra.values():
            if x is not self.spotify:
                x.stop()
        self.extra, self.extra_run = {}, {}
        if self.httpd:
            self.httpd.shutdown()
            self.httpd.server_close()
        self.found_on = False
        if self.udp:
            u, self.udp = self.udp, None
            u.close()


class HubServer(http.server.ThreadingHTTPServer):
    # The default backlog is 5 waiting connections: a screen asks for its 6 scripts at once, and a phone or TV got
    # the 6th refused, so the screen never started. Room for many screens and phones at the same moment.
    request_queue_size = 128
    daemon_threads = True


def home_origin(origin):
    """The origin of a page on the home network (Home Assistant at http://homeassistant.local:8123 or
    http://192.168.1.5:8123, with the FeestDisplay Hub card), or "" for anything else (a site on the internet). Such a
    page may use the admin API, with the PIN like the dashboard: that is no more than any device on the network can
    do already, and a website elsewhere still can't drive the Hub through your browser."""
    try:
        u = urllib.parse.urlsplit(origin or "")
        host = (u.hostname or "").lower()
    except ValueError:
        return ""
    if u.scheme not in ("http", "https") or not host:
        return ""
    try:
        ip = ipaddress.ip_address(host)
        ok = ip.is_private or ip.is_loopback or ip.is_link_local
    except ValueError:
        ok = "." not in host or host.endswith((".local", ".lan", ".home", ".home.arpa", ".internal", ".localdomain"))
    return origin if ok else ""


class HubHandler(http.server.BaseHTTPRequestHandler):
    server_version = "FeestDisplayHub/1"
    STATIC = {"/": ("dashboard.html", "text/html; charset=utf-8"),
              "/app": ("app.html", "text/html; charset=utf-8"),   # the Hub on your phone: the QR code in the dashboard
              "/qr.js": ("qr.js", "text/javascript; charset=utf-8"),
              "/icons.js": ("icons.js", "text/javascript; charset=utf-8"),
              "/gsap.js": ("gsap.min.js", "text/javascript; charset=utf-8"),   # animations: guest page, dashboard
              "/lenis.js": ("lenis.min.js", "text/javascript; charset=utf-8"),   # the dashboard's smooth scrolling
              "/thema.js": ("thema.js", "text/javascript; charset=utf-8"),   # the themes and the wheel, shared with the screens
              "/symbols.js": ("symbols.js", "text/javascript; charset=utf-8"),   # the guest page's symbols
              "/splash.js": ("splash.js", "text/javascript; charset=utf-8"),   # the dashboard's startup animation
              "/sound.js": ("sound.js", "text/javascript; charset=utf-8"),   # the guest page's tap under a finger
              "/decor.js": ("decor.js", "text/javascript; charset=utf-8"),   # seasonal decoration: Christmas, New Year, King's Day and more
              "/apple-touch-icon.png": ("apple-touch-icon.png", "image/png"),   # the logo on a phone's home screen
              "/whats_new.json": ("whats_new.json", "application/json; charset=utf-8")}   # the dashboard's "Wat is er nieuw"
    SCREEN_FILES = {"index.html": "text/html; charset=utf-8", "party.js": "text/javascript; charset=utf-8",
                    "hub.js": "text/javascript; charset=utf-8", "qr.js": "text/javascript; charset=utf-8",
                    "icons.js": "text/javascript; charset=utf-8", "gsap.min.js": "text/javascript; charset=utf-8",
                    "Flip.min.js": "text/javascript; charset=utf-8", "decor.js": "text/javascript; charset=utf-8", "haard.js": "text/javascript; charset=utf-8", "flames.js": "text/javascript; charset=utf-8",
                    "reveal.js": "text/javascript; charset=utf-8", "fireworks.js": "text/javascript; charset=utf-8", "sound.js": "text/javascript; charset=utf-8",
                    "glas.js": "text/javascript; charset=utf-8", "splash.js": "text/javascript; charset=utf-8", "symbols.js": "text/javascript; charset=utf-8", "thema.js": "text/javascript; charset=utf-8",
                    "qrmooi.js": "text/javascript; charset=utf-8"}   # GSAP: the slideshow, counters and Hierna

    def __init__(self, hub, *a, **kw):
        self.hub = hub
        super().__init__(*a, **kw)

    def log_message(self, *args):
        pass

    # Libraries that never change within a release (GSAP, Flip, Lenis, the video of the flames): screens and phones may keep them a day,
    # instead of fetching 100 KB again on every start (a TV notices that).
    LIBS = {"gsap.min.js", "Flip.min.js", "lenis.min.js", "flames.js"}

    def _send(self, code, obj=None, raw=None, ctype="application/json; charset=utf-8", cors=False, headers=None,
              cache=False):
        body = raw if raw is not None else json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "public, max-age=86400" if cache else "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        ha = self._ha_origin()
        if ha:   # the FeestDisplay Hub card in Home Assistant
            self.send_header("Access-Control-Allow-Origin", ha)
            self.send_header("Vary", "Origin")
        elif cors:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Private-Network", "true")
        else:
            # The screen page may stand in our own dashboard (the try-out of a Verrassing); nothing in somebody else's page.
            self.send_header("X-Frame-Options", "SAMEORIGIN" if self.path.startswith("/scherm/") else "DENY")
        self.end_headers()
        self.wfile.write(body)

    def _body(self, cap):
        """The JSON body, or None when it is missing a sane length, too big, or not JSON. Never reads more than cap
        bytes, and never waits for bytes a client announced but doesn't send (a negative length did that)."""
        try:
            n = int(self.headers.get("Content-Length", 0))
            if not 0 <= n <= cap:
                return None
            body = json.loads(self.rfile.read(n) or b"{}")
            return body if isinstance(body, dict) else None
        except (ValueError, OSError):
            return None

    def _ha_origin(self):
        """A page on the home network calling the admin API from another origin (the Hub card in Home Assistant)."""
        origin = self.headers.get("Origin", "")
        if not self.path.startswith("/api/admin/") or not origin:
            return ""
        if urllib.parse.urlsplit(origin).netloc == self.headers.get("Host", ""):
            return ""
        return home_origin(origin)

    def do_OPTIONS(self):
        # Chrome's private-network preflight for screens on another origin; the Hub card's preflight for the admin API.
        ha = self._ha_origin()
        self.send_response(204)
        if ha:
            self.send_header("Access-Control-Allow-Origin", ha)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-SpotiParty-Pin")
            self.send_header("Access-Control-Max-Age", "600")
        else:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(url.query).items()}
        if url.path == "/api/screen":
            code, obj = self.hub.screen_poll(q, self.client_address[0])
            return self._send(code, obj, cors=True)
        if url.path == "/api/cover":   # juicewrld.io: a cover the screens may read the colour of
            try:
                raw = sp_juice.cover(q.get("n", ""))
            except OSError:
                raw = None
            return self._send(200, raw=raw, ctype="image/jpeg", cors=True, cache=True) if raw else self._send(404, {"error": "niet gevonden"}, cors=True)
        if url.path == "/api/ink":   # Tekenen en raden: what was drawn since item "from", for the screens
            with self.hub.lock:
                return self._send(200, self.hub.party.tek_ink_from(q.get("id", ""), int(q["from"]) if q.get("from", "").isdecimal() else 0), cors=True)
        if url.path == "/api/race":   # the Pakjesrace: how far everyone is, for the screens
            with self.hub.lock:
                return self._send(200, self.hub.party.race_screen(), cors=True)
        if url.path == "/api/pijl":   # Vuurpijl op scherp: who stopped, and the bang, for the screens and phones
            with self.hub.lock:
                return self._send(200, self.hub.party.pijl_screen(), cors=True)
        if url.path == "/scherm":
            self.send_response(301)
            self.send_header("Location", "/scherm/" + (("?" + url.query) if url.query else ""))
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if url.path.startswith("/scherm/"):
            # The screen itself, from this hub: any browser or TV on the network opens http://<hub>:8770/scherm/,
            # and the Android TV app shows it, so every screen is always as new as the hub.
            name = url.path[len("/scherm/"):] or "index.html"
            if name in self.SCREEN_FILES:
                try:
                    return self._send(200, raw=(self.hub.web_dir / name).read_bytes(), ctype=self.SCREEN_FILES[name],
                                      cache=name in self.LIBS)
                except OSError:
                    pass
            return self._send(404, {"error": "niet gevonden"})
        if url.path in ("/gast", "/gast/"):
            try:
                return self._send(200, raw=(self.hub.static_dir / "guest.html").read_bytes(), ctype="text/html; charset=utf-8")
            except OSError:
                return self._send(404, {"error": "niet gevonden"})
        if url.path in ("/hulp", "/hulp/", "/bar", "/bar/"):
            try:
                # In the dashboard's own styles, so the two always look alike.
                dash = (self.hub.static_dir / "dashboard.html").read_bytes()
                css, lijst = dash.split(b"<style>", 1)[1].split(b"</style>", 1)[0], dash.split(b"/*gastenlijst*/", 1)[1].split(b"/*einde*/", 1)[0]
                raw = (self.hub.static_dir / ("help.html" if url.path.startswith("/hulp") else "bar.html")).read_bytes().replace(b"/*dashboard*/", css, 1).replace(b"/*gastenlijst*/", lijst, 1)
                return self._send(200, raw=raw, ctype="text/html; charset=utf-8")
            except OSError:
                return self._send(404, {"error": "niet gevonden"})
        if url.path == "/api/hulp":
            return self._help_in() and self._send(200, self.hub.help_state())
        if url.path == "/api/bar":
            return self._bar_in() and self._send(200, self.hub.bar_state())
        if url.path in ("/dj", "/dj/"):
            try:
                return self._send(200, raw=(self.hub.static_dir / "dj.html").read_bytes(), ctype="text/html; charset=utf-8")
            except OSError:
                return self._send(404, {"error": "niet gevonden"})
        if url.path == "/api/dj":
            if not self.hub.dj_ok(self.headers.get("X-FeestDisplay-DJ", "")):
                return self._send(401, {"error": "Deze link werkt niet meer. Vraag de host om de nieuwe link."})
            return self._send(200, self.hub.dj_state())
        if url.path.startswith("/foto/") and url.path.endswith(".jpg"):
            pid = url.path[len("/foto/"):-4]
            if self.hub.photo_id_ok(pid):
                try:
                    raw = (self.hub.photo_dir / (pid + ".jpg")).read_bytes()
                    return self._send(200, raw=raw, ctype="image/png" if raw[:4] == b"\x89PNG" else "image/jpeg", cors=True)
                except OSError:
                    pass
            return self._send(404, {"error": "niet gevonden"})
        if url.path in ("/album", "/album/"):
            try:
                return self._send(200, raw=(self.hub.static_dir / "album.html").read_bytes(), ctype="text/html; charset=utf-8")
            except OSError:
                return self._send(404, {"error": "niet gevonden"})
        if url.path in ("/api/album", "/api/album.zip"):
            if not (self.hub.guest_ok(self.client_address[0]) and self.hub.guest_ok(self.client_address[0], q.get("voter", ""))):
                return self._send(429, {"error": "Even rustig aan."})
            pin = self.headers.get("X-SpotiParty-Pin", "")
            admin = bool(pin) and self.hub.pin_ok(pin, self.client_address[0])
            with self.hub.lock:
                photos, everything = self.hub.album_for(q.get("voter", ""), q.get("k", ""), admin)
                if url.path == "/api/album.zip":
                    if not everything:
                        return self._send(403, {"error": "Alleen met de QR-code van de slideshow."})
                    return self._send(200, raw=self.hub.album_zip(), ctype="application/zip",
                                      headers={"Content-Disposition": 'attachment; filename="FeestDisplay-fotos.zip"'})
                # The key goes to the host only: with it, the album page offers the download.
                return self._send(200, {"hub": self.hub.cfg["name"], "host": sp_hosts.host(self.hub.cfg), "album": photos, "all": everything,
                                        "k": self.hub.cfg["album_key"] if everything else ""})
        if url.path == "/api/guest":
            if not (self.hub.guest_ok(self.client_address[0]) and self.hub.guest_ok(self.client_address[0], q.get("voter", ""))):
                return self._send(429, {"error": "Even rustig aan."})
            return self._send(200, self.hub.guest_state(q.get("voter", "")))
        if url.path == "/spotify/callback":
            try:
                self.hub.spotify.finish(url.query)
                self.hub.spotify.refresh()
                text, ok = "Spotify is gekoppeld aan de FeestDisplay Hub. Je kunt dit venster sluiten.", True
            except sp_spotify.SpotifyError as e:
                text, ok = str(e), False
            # A line icon in FeestDisplay's colours (circle-check or triangle-alert from Lucide), no emoji.
            icon = ('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>' if ok else
                    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>')
            page = (f"<!doctype html><meta charset=utf-8><title>FeestDisplay Hub</title><body style='margin:0;font:17px/1.5 system-ui;"
                    f"background:#0a110b;color:#fff;display:grid;place-items:center;height:100vh;text-align:center;color-scheme:dark'>"
                    f"<div style='max-width:420px;padding:24px'><svg width='48' height='48' viewBox='0 0 24 24' fill='none' "
                    f"stroke='{'#a1cca5' if ok else '#ff7b72'}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>{icon}</svg>"
                    f"<p style='margin:16px 0 0'>{html.escape(text)}</p></div>"
                    + ("<script>setTimeout(()=>window.close(),1500)</script>" if ok else ""))
            return self._send(200, raw=page.encode(), ctype="text/html; charset=utf-8")
        if url.path == "/api/ping":
            return self._send(200, {"hub": self.hub.cfg["name"], "port": self.hub.port}, cors=True)
        if url.path == "/api/setup":
            return self._send(200, {"needed": self.hub.needs_pin(), "hub": self.hub.cfg["name"],
                                    "here": self.hub.setup_allowed(self.client_address[0])})
        if url.path == "/api/admin/wait":
            if not self.hub.pin_ok(self.headers.get("X-SpotiParty-Pin", ""), self.client_address[0]):
                return self._send(401, {"error": "PIN klopt niet."})
            return self._send(200, self.hub.waiting())
        if url.path == "/api/admin/state":
            if self.hub.needs_pin():
                return self._send(401, {"error": "Kies eerst een PIN.", "setup": True})
            if not self.hub.pin_ok(self.headers.get("X-SpotiParty-Pin", ""), self.client_address[0]):
                return self._send(401, {"error": "PIN klopt niet."})
            self.hub.admin_seen = time.time()
            return self._send(200, self.hub.admin_state())
        if url.path == "/api/admin/backup.zip":
            if self.hub.needs_pin() or not self.hub.pin_ok(self.headers.get("X-SpotiParty-Pin", ""), self.client_address[0]):
                return self._send(401, {"error": "PIN klopt niet."})
            with self.hub.lock:
                raw = self.hub.backup_zip()
            day = datetime.date.today().isoformat()
            return self._send(200, raw=raw, ctype="application/zip",
                              headers={"Content-Disposition": f'attachment; filename="FeestDisplay-back-up-{day}.zip"'})
        if url.path in self.STATIC:
            name, ctype = self.STATIC[url.path]
            path = (self.hub.web_dir if name in ("qr.js", "icons.js", "gsap.min.js", "lenis.min.js", "decor.js", "sound.js", "splash.js", "symbols.js", "thema.js") else self.hub.static_dir) / name
            try:
                return self._send(200, raw=path.read_bytes(), ctype=ctype, cache=name in self.LIBS)
            except OSError:
                pass
        self._send(404, {"error": "niet gevonden"})

    def _help_in(self) -> bool:
        """The helpers' PIN, in a header of our own (another website can't send that). When it is wrong, this answers."""
        if not self.hub.help_on():
            self._send(403, {"error": "De hulppagina staat uit. Vraag de host om hem aan te zetten."})
        elif not self.hub.help_ok(self.headers.get("X-FeestDisplay-Hulp", ""), self.client_address[0]):
            self._send(401, {"error": "Deze pincode klopt niet. Na vijf keer fout moet je een minuut wachten."})
        else:
            return True
        return False

    def _bar_in(self) -> bool:
        """The same for the bar and the kitchen, with their PIN."""
        if not self.hub.bar_page_on():
            self._send(403, {"error": "De barpagina staat uit. Vraag de host om hem aan te zetten."})
        elif not self.hub.bar_ok(self.headers.get("X-FeestDisplay-Bar", ""), self.client_address[0]):
            self._send(401, {"error": "Deze pincode klopt niet. Na vijf keer fout moet je een minuut wachten."})
        else:
            return True
        return False

    def do_POST(self):
        url = urllib.parse.urlsplit(self.path)
        if url.path.startswith("/api/guest/"):
            # Guests on the home network: no PIN, only skip votes and quiz guesses, rate-limited per phone.
            if not self.hub.guest_ok(self.client_address[0]):
                return self._send(429, {"error": "Even rustig aan."})
            cap = 5 * 1024 * 1024 if url.path == "/api/guest/message" else 4096   # a message may carry a photo
            body = self._body(cap)
            if body is None:
                big = self.headers.get("Content-Length", "0").isdigit() and int(self.headers["Content-Length"]) > cap
                return self._send(413, {"error": "Die foto is te groot."}) if big else self._send(400, {"error": "json"})
            if not self.hub.guest_ok(self.client_address[0], str(body.get("voter", "")) if isinstance(body, dict) else "",
                                     url.path in ("/api/guest/ink", "/api/guest/race")):
                return self._send(429, {"error": "Even rustig aan."})
            code, obj = self.hub.guest_action(url.path[len("/api/guest/"):], body)
            return self._send(code, obj)
        if url.path == "/api/juice":   # a header of our own, as for the DJ below
            body = self._body(4096)
            if body is None:
                return self._send(400, {"error": "json"})
            try:
                return self._send(*self.hub.juice_in(self.headers.get("X-FeestDisplay-PC", ""), body))
            except (TypeError, ValueError):
                return self._send(400, {"error": "Ongeldige invoer."})
        if url.path.startswith("/api/hulp/"):
            if not self._help_in():
                return None
            body = self._body(4096)
            if body is None:
                return self._send(400, {"error": "json"})
            try:
                return self._send(*self.hub.help_action(url.path[len("/api/hulp/"):], body))
            except (TypeError, ValueError):
                return self._send(400, {"error": "Ongeldige invoer."})
        if url.path.startswith("/api/bar/"):
            if not self._bar_in():
                return None
            body = self._body(4096)
            if body is None:
                return self._send(400, {"error": "json"})
            return self._send(*self.hub.bar_action(url.path[len("/api/bar/"):], body))
        if url.path.startswith("/api/dj/"):
            # The key in a header of our own: another website can't send that, so it can't act for the DJ.
            if not self.hub.dj_ok(self.headers.get("X-FeestDisplay-DJ", "")):
                return self._send(401, {"error": "Deze link werkt niet meer. Vraag de host om de nieuwe link."})
            body = self._body(4096)
            if body is None:
                return self._send(400, {"error": "json"})
            return self._send(*self.hub.dj_action(url.path[len("/api/dj/"):], body))
        if url.path.startswith("/api/ha/"):   # Home Assistant's rest_command; a header of our own, as for the DJ
            if not self.hub.ha_ok(self.headers.get("X-FeestDisplay-Key", "")):
                return self._send(401, {"error": "De sleutel klopt niet. Kopieer de regels opnieuw uit het dashboard."})
            body = self._body(4096)
            if body is None:
                return self._send(400, {"error": "json"})
            try:
                return self._send(*self.hub.ha_do(url.path[len("/api/ha/"):], body))
            except (TypeError, ValueError):
                return self._send(400, {"error": "Ongeldige invoer."})
        if not url.path.startswith("/api/admin/") and url.path != "/api/setup":
            return self._send(404, {"error": "niet gevonden"})
        # Same-origin, or a page on the home network (the Hub card in Home Assistant): a page elsewhere on the web
        # can't drive the hub through your browser.
        origin = self.headers.get("Origin")
        if origin and urllib.parse.urlsplit(origin).netloc != self.headers.get("Host", "") and not self._ha_origin():
            return self._send(403, {"error": "origin"})
        if url.path == "/api/setup":
            body = self._body(1024)
            if body is None:
                return self._send(400, {"error": "json"})
            return self._send(*self.hub.setup(body.get("pin"), self.client_address[0]))
        if self.hub.needs_pin():
            return self._send(401, {"error": "Kies eerst een PIN.", "setup": True})
        if not self.hub.pin_ok(self.headers.get("X-SpotiParty-Pin", ""), self.client_address[0]):
            return self._send(401, {"error": "PIN klopt niet."})
        if url.path == "/api/admin/restore":   # the back-up itself (a zip), not JSON
            n = self.headers.get("Content-Length", "")
            if not n.isdigit() or int(n) > self.hub.BACKUP_MAX:
                return self._send(413, {"error": "De back-up is te groot."})
            return self._send(*self.hub.restore_zip(self.rfile.read(int(n))))
        cap = 5 * 1024 * 1024 if url.path in ("/api/admin/photo-add", "/api/admin/surprise") else 64 * 1024   # a photo from the dashboard
        body = self._body(cap)
        if body is None:
            return self._send(400, {"error": "json"})
        try:
            code, obj = self.hub.admin(url.path[len("/api/admin/"):], body)
        except (TypeError, ValueError):
            code, obj = 400, {"error": "Ongeldige invoer."}
        self._send(code, obj)


def home_time():
    """A server or container that was never told where it stands runs on UTC: midnight, the feast days, the house rules and the
    surprises would all come an hour or two late. Then it is Dutch time. Another zone: set TZ (TZ=UTC keeps UTC)."""
    if not os.environ.get("TZ") and hasattr(time, "tzset") and time.timezone == 0 and not time.daylight:
        os.environ["TZ"] = "CET-1CEST,M3.5.0,M10.5.0/3"   # written out, since a small container has no list of time zones
        time.tzset()


def main():
    home_time()
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--port", type=int, default=PORT)
    ap.add_argument("--data", type=pathlib.Path, default=default_data_dir())
    ap.add_argument("--web", type=pathlib.Path, default=HERE.parent / "web")
    ap.add_argument("--setup-remote", action="store_true",
                    help="the first PIN may be chosen from any device on the network (a Raspberry Pi); a PIN the Hub "
                         "made up earlier is still offered to be replaced")
    ap.add_argument("--setup-pin", action="store_true",
                    help="the first PIN may be chosen from any device on the network (a server, a Raspberry Pi); without it only on this computer")
    a = ap.parse_args()
    hub = Hub(a.data, a.web, a.port, setup_pin=a.setup_pin, setup_remote=a.setup_remote).start()
    for u in hub.admin_state()["urls"]:
        print(f"FeestDisplay Hub: {u}")
    if hub.needs_pin():
        where = "hierboven" if hub.setup_pin or hub.setup_remote else f"op deze computer (http://127.0.0.1:{hub.port}/)"
        print(f"Nog geen PIN: open het dashboard {where} en kies er een.   (Ctrl+C stopt)")
    else:
        print(f"Dashboard-PIN: {hub.cfg['pin']}   (Ctrl+C stopt)")
    try:
        while True:
            time.sleep(3600)
    except KeyboardInterrupt:
        hub.stop()


if __name__ == "__main__":
    main()
