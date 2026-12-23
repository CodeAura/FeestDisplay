"""The welcome show by itself: it waits for a screen that is on, survives a restart of the Hub, and plays once a day.

    python3 tools/test_welcome.py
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


def wait(what, secs=8.0):
    end = time.time() + secs
    while time.time() < end:
        hub.spotify.refresh()   # the music keeps playing
        if what():
            return True
        time.sleep(.2)
    return False


hub = H.Hub(data, demo_hub.ROOT / "web", 0).start()
assert wait(lambda: hub.welcome_due) and not wait(lambda: hub.welcome_at, 3)   # music, but no screen on: it waits
hub.stop()
hub = H.Hub(data, demo_hub.ROOT / "web", 0).start()                            # an update in between: not lost
assert wait(lambda: hub.welcome_due)
hub.screen_poll({"id": "test-screen", "name": "TV", "kind": "web", "v": "web-5"}, "127.0.0.1")
assert wait(lambda: hub.welcome_at), "a screen is on: now it plays"
at = hub.welcome_at
hub.screen_poll({"id": "test-screen", "name": "TV", "kind": "web", "v": "web-5"}, "127.0.0.1")
assert not wait(lambda: hub.welcome_at != at or hub.welcome_due, 3)             # once a day
hub.stop()
print("welcome ok")
