"""The photo slideshow: in a pause of the music and a short break, never during Afsluiten or the Party Break.

    python3 tools/test_slideshow.py
"""
import json
import pathlib
import sys
import tempfile
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import demo_hub  # noqa: E402

H = demo_hub.H
H.sp_spotify.Spotify = demo_hub.FakeSpotify
H.DISCOVERY_PORT = 0
data = pathlib.Path(tempfile.mkdtemp())
(data / "hub.json").write_text(json.dumps({"pin": "1234", "pin_chosen": True, "source": "spotify", "name": "Test"}), "utf-8")
hub = H.Hub(data, demo_hub.ROOT / "web", 0)   # not started: nothing changes by itself
hub.cfg.update(photos_on=True, album_show="pause", album_now=False)
hub.album = [{"id": "a" * 16, "name": "Daan", "text": "", "at": time.time()}]
paused = False
hub.music_paused = lambda: paused

assert not hub.slideshow()                       # the music plays
paused = True
assert hub.slideshow()                           # the host paused it
paused = False
hub.brk = {"id": "b", "until": hub.now_ms() + 60000}
assert hub.slideshow()                           # a short break
hub.brk = None

for start, stop in ((lambda: hub.end_start({"last": "now"}), "thanks"),
                    (lambda: hub.pause_start({"last": "now"}), "on")):
    for by_hand in (False, True):
        hub.cfg["album_now"] = by_hand
        hub.spotify.refresh()
        assert not start() and hub.end["phase"] != "soon"
        for phase in (hub.end["phase"], "vote", "last", stop):
            hub.end["phase"] = phase
            for paused in (False, True):
                assert hub.slideshow() is None, (hub.end["kind"], phase, by_hand, paused)
        hub.end = None
hub.cfg["album_now"], paused = False, True
assert hub.slideshow()                           # over: as before
hub.pause_start({"last": "now", "in": 30})
assert hub.end["phase"] == "soon" and hub.slideshow()   # only planned: nothing changes yet
hub.end = None

# The evening in numbers on both screens: nothing yet, then counted up to the moment it ended.
P = hub.party
P.new_party()
st = P.stats()
assert (st["mins"], st["guests"], st["busy"], st["emos"], st["reqs"], st["artist_n"]) == (0, 0, "", 0, 0, 0), st
m = int(time.time() // 60)
P.history = [[m - 90, 0, 0], [m - 80, 3, 1], [m - 40, 9, 8], [m, 4, 20]]
P.artists = {"A": 4, "B": 1}
hub.cfg["emo_on"] = True
P.emoji("g-1", [2, 1])
P._req_playing({"id": "r", "voter": "g-1", "name": "Daan", "title": "T", "artist": "A", "state": "ok"})
st = P.stats((m - 20) * 60)
assert (st["mins"], st["guests"], st["emos"], st["reqs"], st["artist_n"], st["artists"]) == (60, 9, 3, 1, 4, 2), st
assert st["busy"] == time.strftime("%H:%M", time.localtime((m - 40) * 60))
P.new_party()
assert not P.stats()["emos"] and not P.stats()["reqs"]
print("slideshow ok")
