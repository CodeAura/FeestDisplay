"""A FeestDisplay Hub with made-up music and guests, for screenshots of the screen, the dashboard and the guest page.

    python3 tools/demo_hub.py                  # Hub on http://127.0.0.1:8770, PIN 1234, scene "screen"
    echo games > /tmp/feestdisplay-demo/scene    # switch the scene while it runs

The real Hub (hub/feestdisplay_hub.py) runs with a fake Spotify account: it "plays" Zomeravond by De Voorbeelden
(cover: tools/demo/cover.jpg) and the party games have five guests. Nothing talks to Spotify. Open the screen at
http://127.0.0.1:8770/scherm/?hub=127.0.0.1:8770&name=Woonkamer-pc and seed the lyrics first (see LYRICS below:
the screen reads them from localStorage "party.lyr.v3.de voorbeelden\\nzomeravond").

Scenes: screen, next (the next song, Neonlicht), pause (the music paused), games, notice, quiz, reveal, winner,
year (Raad het jaar), yearreveal, buzz (Snelle ronde: Daan pressed first), buzzok, dj (DJ Mode with VirtualDJ),
djhistory (DJ Mode from VirtualDJ's tracklist: no position, no cover), djpage (DJ Mode with requests, votes and messages for
the DJ page /dj#demo), choose (no music source chosen yet), nooit, pubquiz, wod, rad and tek (the newer party games),
kerst (the Christmas decoration), oudnieuw (New Year, with its clock in December),
skip (two want to skip), race (the Pakjesrace) and pijl (Vuurpijl op scherp): in the demo on any day. bijna (two minutes to midnight on New Year's Eve; bijna70: 70 seconds).
A decoration goes with any scene: "notice+oudnieuw".
"""
import argparse
import math
import base64
import json
import pathlib
import sys
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "hub"))
import sp_party  # noqa: E402
import feestdisplay_hub as H  # noqa: E402

sp_party.sp_race.season = sp_party.sp_pijl.season = lambda now=None: True   # the holiday games, all year round in the demo

COVER = "data:image/jpeg;base64," + base64.b64encode((ROOT / "tools/demo/cover.jpg").read_bytes()).decode()
SONG = {"id": "demo-zomeravond", "title": "Zomeravond", "artist": "De Voorbeelden", "album": "Zomeravond",
        "duration": 214000, "year": 1998}
POSITION = 61000   # where the song stays: on "Dit is onze zomeravond"
# The "next" scene: the next song has started (the website's 3D room shows the lamp changing colour).
NEON = "data:image/jpeg;base64," + base64.b64encode((ROOT / "tools/demo/cover-neon.jpg").read_bytes()).decode()
SONG2 = {"id": "demo-neonlicht", "title": "Neonlicht", "artist": "Stadslichten", "album": "Neonlicht", "duration": 198000, "year": 2019}
UPNEXT = [{"title": "Neonlicht", "artist": "Stadslichten", "art": COVER},
          {"title": "Dansen tot de zon", "artist": "De Voorbeelden", "art": COVER},
          {"title": "Laatste ronde", "artist": "Het Vreugdeteam", "art": COVER}]
UPNEXT2 = [{"title": "Dansen tot de zon", "artist": "De Voorbeelden", "art": COVER},
           {"title": "Laatste ronde", "artist": "Het Vreugdeteam", "art": COVER},
           {"title": "Zon op het dak", "artist": "Zomerkoor", "art": COVER}]
LYRICS2 = ("S[00:20.00]De stad gaat nooit slapen\n[00:27.00]Wij dansen in het neonlicht\n"
           "[00:34.00]Tot de zon weer opkomt\n[00:41.00]Nog één keer, nog één keer")
LYRICS = ("S[00:41.00]De zon zakt weg achter de daken\n[00:48.50]We hebben nergens meer haast\n"
          "[00:55.00]Dit is onze zomeravond\n[01:08.00]Zet hem harder, nog één keer\n"
          "[01:15.00]We dansen tot de lampen aangaan\n[01:22.00]En niemand gaat nog naar huis")
POOL = [("Neonlicht", "Stadslichten"), ("Strandfeest", "Zandkastelen"), ("Confetti", "Dansvloer"),
        ("Dansen tot de zon", "De Voorbeelden"), ("Laatste ronde", "Het Vreugdeteam"), ("Polonaise", "De Kroeg"),
        ("Zomerregen", "Lente"), ("Fietsen naar zee", "De Duinen"), ("Lampionnen", "Tuinfeest"),
        ("Middernacht", "Sterrenkijkers"), ("Ijsjes", "Hittegolf"), ("Vuurwerk", "Oudjaar"), ("Kampvuur", "De Bossen"),
        ("Disco", "Glitterbal"), ("Karaoke", "De Microfoons"), ("Slingers", "Verjaardag"), ("Gouden uur", "Avondrood"),
        ("Terras", "Zonnebrillen"), ("Na de regen", "Zomeravond"), ("Hand in hand", "De Voorbeelden")]
GUESTS = [("g-demo-sanne-0001", "Sanne", 285), ("g-demo-daan-00002", "Daan", 240), ("g-demo-noor-00003", "Noor", 190),
          ("g-demo-mila-00004", "Mila", 145), ("g-demo-ruben-0005", "Ruben", 90)]
SCREENS = [("demo-keuken", "Keuken-tablet", "ha", "192.168.1.44"), ("demo-tv", "Woonkamer TV", "tv", "192.168.1.31"),
           ("demo-zolder", "Zolder", "pi", "192.168.1.52")]


def run_race(p, race_id):
    """The demo's guests tap: each at their own speed."""
    time.sleep(max(0, p.race["go"] - time.time()))
    go = time.time()
    while p.race and p.race["id"] == race_id and not p.race["done"]:
        for i, (v, _, _) in enumerate(GUESTS):
            t = time.time() - go
            p.race_tap(v, race_id, int(t * (6.6 - i * .55) + 4 * math.sin(t / 2 + i * 2)))
        time.sleep(.5)


def run_pijl(p, pijl_id):
    """The demo's guests stop one by one; Ruben always waits too long."""
    go = p.pijl["go"]
    for i, after in enumerate((3.5, 5.5, 8, 11)):
        time.sleep(max(0, go + after - time.time()))
        p.pijl_stop(GUESTS[i][0], pijl_id)


class FakeSpotify:
    """What the Hub uses of sp_spotify.Spotify, with one account playing the demo song."""
    redirect = "http://127.0.0.1:8770/spotify/callback"

    def __init__(self, cfg, save, port):
        self.cfg, self.player, self.player_err = cfg, None, ""
        self.active_key = "mike"
        self.song, self.art, self.upnext, self.position = SONG, COVER, UPNEXT, POSITION
        self.playing = True
        self.refresh()

    RELAY = "https://feestdisplay.nl/callback.html"

    def linked(self):
        return True

    def active(self):
        return {"key": self.active_key, "name": {"mike": "Mike", "sanne": "Sanne"}[self.active_key]}

    def accounts(self):
        return [{"key": k, "name": n, "user": k, "image": "", "active": k == self.active_key,
                 "playing": k == self.active_key} for k, n in (("mike", "Mike"), ("sanne", "Sanne"))]

    def refresh(self, with_queue=False):
        now = time.time()
        self.player = dict(self.song, playing=self.playing, device="Woonkamer TV", volume=62, at=now, art=self.art,
                           progress=self.position, progress_at=int(now * 1000), upnext=self.upnext,
                           next=self.upnext[0]["title"] + " · " + self.upnext[0]["artist"])

    def control(self, cmd):
        if cmd in ("play", "pause"):   # Afsluiten and the big pause stop the demo music; "Feest gaat verder" plays it
            self.playing = cmd == "play"
            self.refresh()

    def set_volume(self, vol):
        pass

    def queue(self, uri):
        print("FakeSpotify.queue", uri, flush=True)   # proof for verzoeknummers and "Stem het volgende nummer"

    def queue_ahead(self, uri):
        return []

    def search(self, text, n=8):
        words = text.lower().split()
        return [dict(t, art="") for t in pool_tracks()
                if all(w in (t["title"] + " " + t["artist"]).lower() for w in words)][:n]

    def use(self, key):
        self.active_key = key

    def playlists(self):
        return [{"id": "demo", "name": "Feestje!", "tracks": len(POOL)}]

    def playlist(self, text):
        return "Feestje!", pool_tracks()

    def remove(self, key):
        pass

    def unlink(self):
        pass

    def login_url(self, client, hub=""):
        return ""

    def finish(self, pasted):
        pass


class FakeDeck:
    """A DJ's software playing the next song; from a history nobody knows where it is."""
    # The DJ's library: key and tempo of a few songs (the rest "comes from the internet", see KEYS).
    LIB = [("Stadslichten", "Neonlicht", "Am", 124), ("Zandkastelen", "Strandfeest", "C", 122),
           ("De Voorbeelden", "Dansen tot de zon", "Em", 126), ("Dansvloer", "Confetti", "F", 128)]

    def __init__(self, via):
        self.via = via
        self.lib = H.sp_key.library(self.LIB)

    def load(self):
        pass

    def read(self):
        song = SONG2 if self.via == "network" else {"title": "Strandfeest", "artist": "Zandkastelen", "duration": 0}
        return {"title": song["title"], "artist": song["artist"], "playing": True, "duration": song["duration"],
                "progress": 28500 if song["duration"] else 0,
                "key": H.sp_key.parse("Am") if self.via == "network" else None, "bpm": 124 if self.via == "network" else 0}


KEYS = {"Laatste ronde": ("Dm", 125), "Polonaise": ("G", 132), "Zomerregen": ("F#m", 98)}   # "online"


def pool_tracks():
    return [{"id": f"demo-{i}", "uri": f"spotify:track:demo{i}", "title": t, "artist": a} for i, (t, a) in enumerate(POOL)]


def set_scene(hub, scene):
    p, now = hub.party, time.time()
    scene, _, decor = scene.partition("+")
    for k in ("newyear", "yearclock"):   # back to the Hub's own
        hub.__dict__.pop(k, None)
    if scene.startswith("bijna"):   # as if it is 23:58 on New Year's Eve: the clock, the big countdown and all that follows
        decor, at, year = "oudnieuw", round((now + int(scene[5:] or 120)) * 1000), time.localtime(now).tm_year + 1
        info = lambda: {"at": at, "now": round(time.time() * 1000), "year": year}
        hub.newyear = lambda *_: info() if abs(at - time.time() * 1000) <= 120000 else None
        hub.yearclock = lambda *_: info() if at > time.time() * 1000 else None
    with hub.lock:
        hub.notice = None
        hub.cfg.update(vote_on=False, msg_on=False, vote_needed=4)
        kind = {"dj": "virtualdj", "djpage": "virtualdj", "djhistory": "virtualdj", "choose": ""}.get(scene, "spotify")
        hub.cfg.update(source=kind, dj_name="DJ Sanne")
        hub.dj.setup()
        hub.dj.reader = FakeDeck("history" if scene == "djhistory" else "network")
        H.sp_key.online = lambda artist, title: (H.sp_key.parse(KEYS[title][0]), KEYS[title][1]) if title in KEYS else None
        hub.dj.online = H.sp_key.Online()
        hub.cfg["dj_key"] = "demo"
        p.reqs, p.notes = [], []
        p.req_now = None
        H.sp_dj.details = lambda artist, title: {"art": NEON if title == SONG2["title"] else "", "album": title, "year": SONG2["year"]}
        act = hub.spotify.active()
        hub.jam, hub.jam_acct, hub.jam_note = "https://open.spotify.com/socialsession/5ma7h1pxUeK2VZ5pDlDGqP", act and act["key"], ""
        p.quiz_on, p.round, p.next_on, p.next, p.bingo = False, None, False, None, None
        p.year_on, p.yround, p.buzz_on, p.buzz = False, None, False, None
        p.msg_now, p.msgs, p.shown, p.voters, p.winner_until = None, [], [], set(), 0.0
        p.nooit_on = p.trivia_on = p.wod_on = p.rad_on = p.tek_on = p.race_on = p.pijl_on = False
        p.nooit = p.trivia = p.wod = p.rad = p.tek = None
        p.rad_rules = []
        p.race = p.pijl = None
        p.guests_seen = {v: now + 3600 for v, _, _ in GUESTS}   # they are here
        hub.cfg.update(decor=decor or (scene if scene in ("kerst", "oudnieuw") else "off"), welcome_auto=False)
        p.scores = {v: {"name": n, "pts": pts, "quiz": pts // 2, "bingo": pts // 3, "next": pts - pts // 2 - pts // 3}
                    for v, n, pts in GUESTS}
        p.names = {v: n for v, n, _ in GUESTS}
        p.guests_seen.update({v: now for v, _, _ in GUESTS})
        p.songs, p.artists, p.msg_count = 47, {"De Voorbeelden": 9, "Stadslichten": 6, "Het Vreugdeteam": 5, "Neon Nachten": 4, "De Zomerband": 3}, 23   # the evening in numbers
        m0 = int(now // 60) - 199   # the last 200 minutes, for the dashboard's charts: guests come in, songs add up
        p.history = [[m0 + i, round(min(14, i / 9) + 2 * math.sin(i / 7)) if i > 4 else 0, i * 47 // 199] for i in range(200)]
        sp = hub.spotify
        if scene == "next":
            sp.song, sp.art, sp.upnext, sp.position = SONG2, NEON, UPNEXT2, 28500
        else:
            sp.song, sp.art, sp.upnext, sp.position = SONG, COVER, UPNEXT, POSITION
        sp.playing = scene != "pause"
        sp.refresh()
        p.song = sp.song["id"]
        t = sp.upnext[1]   # Lisa asked for the second one: her name stands above it in Hierna
        p.reqs = [{"id": "rq2", "voter": "g-demo-lisa-00006", "name": "Lisa", "uri": "spotify:track:demo", "title": t["title"],
                   "artist": t["artist"], "art": "", "at": now - 300, "votes": set(), "state": "ok"}]
        p.set_pool("Feestje!", pool_tracks())
        hub.cfg["pool_url"] = "https://open.spotify.com/playlist/0DemoFeestje0000000000"   # the thank-you screen's QR
        if scene == "games":
            hub.cfg.update(vote_on=True, msg_on=True)
            p.msg_now = {"id": "m1", "voter": GUESTS[0][0], "name": "Sanne", "text": "Gefeliciteerd Tim! Op naar de 30!", "until": now + 3600}
            p.msgs = [{"id": "m2", "voter": GUESTS[2][0], "name": "Noor", "text": "Mag Neonlicht nog een keer?", "at": now - 40}]
            p.req_now = {"id": "rq1", "voter": GUESTS[3][0], "name": "Mila", "title": sp.song.get("title", ""),
                         "artist": sp.song.get("artist", ""), "at": now}   # Mila's request plays: the screen says so
            p.next_on = True
            p.next = {"id": "n1", "song": p.song, "options": p.pool[:3], "queued": None, "closed": False,
                      "until": now + 44,
                      "votes": {GUESTS[0][0]: 0, GUESTS[1][0]: 0, GUESTS[2][0]: 1, GUESTS[3][0]: 0, GUESTS[4][0]: 2}}
            p.bingo = {"id": "b1", "played": {t["id"] for t in p.pool[3:9]} | {p.song}, "played_titles": set(),
                       "cards": {}, "winners": [], "show": None}
            # Sanne's card: one row away from bingo
            p.bingo["cards"][GUESTS[0][0]] = [3, 4, 5, 9, 0, 6, 10, 11, 7, 12, 8, 13, 14, 15, 16, 17]
            for v, _, _ in GUESTS[1:]:
                p._card(v)
        elif scene == "skip":
            hub.cfg["vote_on"], p.voters = True, {GUESTS[1][0], GUESTS[3][0]}
        elif scene == "notice":
            hub.notice = {"id": "demo", "text": "De pizza's zijn er!", "style": "party", "secs": 0, "until": 0, "targets": []}
        elif scene == "quiz":
            pass
            p.quiz_on = True
            p.voters = {GUESTS[1][0], GUESTS[3][0]}
            p.round = {"id": "q1", "title": SONG["title"], "artist": SONG["artist"], "start": now,
                       "until": now + 9.6, "reveal_until": now + 3600,
                       "guesses": {v: {"part": "title", "tries": 1, "pts": 0} for v, _, _ in GUESTS[:3]}}
        elif scene == "reveal":
            p.quiz_on = True
            p.round = {"id": "q1", "title": SONG["title"], "artist": SONG["artist"], "start": now - 20,
                       "until": now - 1, "reveal_until": now + 3600, "guesses": {}}
        elif scene in ("year", "yearreveal"):
            p.set_year(True, SONG["title"], SONG["year"])
            p.yround["guesses"] = {GUESTS[0][0]: 1997, GUESTS[1][0]: 2004, GUESTS[2][0]: 1985, GUESTS[3][0]: 1999}
            if scene == "year":
                p.yround["until"], p.yround["reveal_until"] = now + 3600, now + 3700
            else:
                p.yround["until"], p.yround["reveal_until"] = now - 1, now + 3600
        elif scene in ("buzz", "buzzok"):
            p.set_buzz(True, SONG["title"])
            p.buzz["open_at"], p.buzz["close_at"] = now - 5, now + 3600
            p.buzz["who"] = {"voter": GUESTS[1][0], "name": "Daan"}
            if scene == "buzzok":
                p.buzz["ok"], p.buzz["who"] = {"name": "Daan", "until": now + 3600}, None
        elif scene == "djpage":
            hub.cfg.update(vote_on=True, msg_on=True, req_on=True)
            hub.dj.refresh()
            p.song = hub.dj.player["id"]   # the deck's song is on: its skip votes stay
            g = [v for v, _, _ in GUESTS]
            for i, (title, artist, ago, votes) in enumerate([("Dansen tot de zon", "De Voorbeelden", 200, g[1:5]),
                    ("Strandfeest", "Zandkastelen", 520, g[2:4]), ("Laatste ronde", "Het Vreugdeteam", 90, g[3:4]),
                    ("Polonaise", "De Kroeg", 30, []), ("Zomerregen", "Lente", 15, [])]):
                p.reqs.append({"id": f"r{i}", "voter": g[i], "name": GUESTS[i][1], "uri": f"itunes:{i}", "title": title,
                               "artist": artist, "art": "", "at": now - ago, "votes": set(votes) - {g[i]}, "state": "wait"})
            p.reqs.append({"id": "r9", "voter": g[4], "name": "Ruben", "uri": "itunes:9", "title": "Confetti", "artist": "Dansvloer",
                           "art": "", "at": now - 900, "votes": set(), "state": "ok"})
            p.notes = [{"id": "n1", "name": "Noor", "text": "Kun je over tien minuten iets rustigs draaien? Dan komt de taart!", "at": now - 300, "only": True},
                       {"id": "n2", "name": "Daan", "text": "Wat een feest, DJ!", "at": now - 60, "only": False}]
            p.voters = set(g[:2])
            for r in p.reqs:   # look the keys up now, so the first view has them
                hub.dj.key(r["artist"], r["title"])
        elif scene == "nooit":
            p.nooit_on, g = True, [v for v, _, _ in GUESTS]
            p.nooit = {"id": "no1", "q": "tijdens een feest in slaap gevallen", "until": now - 1, "reveal_until": now + 3600,
                       "answers": {v: i != 4 for i, v in enumerate(g)}, "named": {g[1]}}
        elif scene == "pubquiz":
            p.trivia_on = True
            p.trivia = {"id": "tr1", "q": "Wat is de hoofdstad van Australië?", "right": 1, "until": now + 24,
                        "options": ["Sydney", "Canberra", "Perth", "Melbourne"], "reveal_until": now + 3600,
                        "answers": {GUESTS[0][0]: 1, GUESTS[1][0]: 0, GUESTS[2][0]: 1}}
        elif scene == "wod":
            p.wod_on, p.wod_in = True, {v for v, _, _ in GUESTS}
            p.wod = {"id": "wo1", "voter": GUESTS[1][0], "name": "Daan", "choice": "dare", "until": now + 3600, "swapped": False,
                     "done": None, "text": "Doe je beste dansje, tot het refrein voorbij is"}
        elif scene == "rad":
            p.rad_on, p.rad_in = True, {v for v, _, _ in GUESTS}
            outs = [("Drink 2", "Drink 2 slokken"), ("Deel 3 uit", "Deel 3 slokken uit"), ("Iedereen", "Iedereen drinkt"),
                    ("Regel", "Maak een regel"), ("Vrij", "Niks aan de hand"), ("Links", "Je linkerbuur drinkt")]
            p.rad = {"id": "ra1", "voter": GUESTS[2][0], "name": "Noor", "names": [n for _, n, _ in GUESTS], "pick": 2,
                     "at": now - 9, "land": now - 1, "rule": False, "outs": outs, "oi": 1}
        elif scene == "tek":
            p.tek_on, p.tek_in = True, {v for v, _, _ in GUESTS}
            sun = [n for i in range(25) for n in (int(850 + 70 * math.cos(i * math.pi / 12)), int(130 + 70 * math.sin(i * math.pi / 12)))]
            ink = [["s", 0, 1, 260, 380, 260, 680, 640, 680, 640, 380, 260, 380], ["s", 1, 1, 200, 400, 450, 180, 700, 400],
                   ["s", 7, 1, 400, 680, 400, 520, 500, 520, 500, 680], ["s", 2, 1, *sun],
                   ["s", 4, 1, 80, 690, 920, 690], ["s", 0, 1, 560, 270, 560, 170, 610, 170, 610, 315]]
            p.tek = {"id": "te1", "voter": GUESTS[3][0], "name": "Mila", "options": ["huis"], "word": "huis", "start": now - 30,
                     "until": now + 50, "ink": ink, "ink_n": 200, "tries": {}, "done": 0,
                     "right": [[GUESTS[0][0], "Sanne", 82]]}
        elif scene == "race":   # a phone with the guest page open can join at the start line
            p.race_on, p.race_in = True, {v for v, _, _ in GUESTS}
            if p.race_start() == "":
                threading.Thread(target=run_race, args=(p, p.race["id"]), daemon=True).start()
        elif scene == "pijl":
            p.pijl_on, p.pijl_in = True, {v for v, _, _ in GUESTS}
            if p.pijl_start() == "":
                p.pijl["boom"] = p.pijl["go"] + 13
                threading.Thread(target=run_pijl, args=(p, p.pijl["id"]), daemon=True).start()
        elif scene == "winner":
            p.winner_until = now + 3600


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--port", type=int, default=8770)
    ap.add_argument("--data", type=pathlib.Path, default=pathlib.Path("/tmp/feestdisplay-demo"))
    a = ap.parse_args()
    a.data.mkdir(parents=True, exist_ok=True)
    (a.data / "hub.json").write_text(json.dumps({
        "pin": "1234", "pin_chosen": True, "source": "spotify", "name": "Woonkamer-pc",
        "lights": {"url": "http://homeassistant.local:8123", "token": "demo", "ids": ["light.woonkamer", "light.staande_lamp"],
                   "found": [{"id": "light.keuken", "name": "Keuken"}, {"id": "light.staande_lamp", "name": "Staande lamp"},
                             {"id": "light.woonkamer", "name": "Woonkamer"}], "bright": 70, "on": False}}), "utf-8")
    H.sp_spotify.Spotify = FakeSpotify
    H.DISCOVERY_PORT = 0   # any free port: real screens on this network must never find the demo
    H.lan_addresses = lambda: ["192.168.1.20"]   # the screenshots don't show your own address
    H.sp_lights.Lights.fire = lambda *a, **k: None   # there is no Home Assistant
    hub = H.Hub(a.data, ROOT / "web", a.port).start()
    scene_file = a.data / "scene"
    scene_file.write_text("screen", "utf-8")
    current = ""
    print(f"FeestDisplay demo Hub: http://127.0.0.1:{a.port}/  PIN 1234  scene file {scene_file}", flush=True)
    try:
        while True:
            for sid, name, kind, ip in SCREENS:   # three more screens that are always online
                with hub.lock:
                    hub.screens[sid] = {"name": name, "kind": kind, "ip": ip, "seen": time.time(),
                                        "song": "Zomeravond – De Voorbeelden", "v": "demo", "ctl": kind != "ha",
                                        "playing": True, "res": ""}
            scene = scene_file.read_text("utf-8").strip() or "screen"
            if scene != current:
                set_scene(hub, scene)
                current = scene
                print("scene:", scene, flush=True)
            time.sleep(0.5)
    except KeyboardInterrupt:
        hub.stop()


if __name__ == "__main__":
    main()
