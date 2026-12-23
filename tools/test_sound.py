"""Tests for the volume of the sounds: it follows Spotify's, and a duck always brings the music back to where it was.

    python3 tools/test_sound.py
"""
import os
import pathlib
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402

with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    sp, sent = hub.spotify, []
    vol = lambda: hub.screen_poll({"id": "tv-een", "name": "tv"}, "192.168.1.9")[1]["sound"]["vol"]  # noqa: E731
    assert vol() == 50                                       # Spotify not linked at the Hub: the slider alone
    sp.linked = lambda: True
    assert vol() == 50                                       # a volume never heard
    for v, want in ((100, 50), (50, 12.5), (20, 5), (0, 5), (None, 5), (80, 32)):   # None: the last one known
        sp.player = {"title": "", "volume": v, "at": time.time()}
        assert vol() == want, (v, vol())
    assert hub.admin("party", {"sound_follow": False})[0] == 200 and vol() == 50
    assert hub.admin("party", {"sound_follow": True, "sound_vol": 100})[0] == 200 and vol() == 64
    assert hub.admin("party", {"sound_loud": True})[0] == 200 and vol() == 400     # over the music, and it still follows
    assert hub.admin("party", {"sound_follow": False, "sound_vol": 5})[0] == 200 and vol() == 387.5
    assert hub.admin("party", {"sound_loud": False, "sound_follow": True, "sound_vol": 100})[0] == 200 and vol() == 64
    print("ok  geluid volgt Spotify", flush=True)

    sp._call = lambda m, path, **k: (sent.append(int(path.split("=")[1])), (204, None))[1]
    hub._duck(0.5, 0.3)
    time.sleep(0.1)
    assert sent == [40] and sp.player["volume"] == 40 and vol() == 64      # the music down, the sound not with it
    time.sleep(0.4)                                                        # on its way back: a second moment
    hub._duck(0.5, 0.2)
    time.sleep(1.2)
    assert sent[-1] == 80 and sp.player["volume"] == 80 and hub.duck_orig is None and vol() == 64, sent
    sp._call = lambda m, path, **k: (403, None)                            # a device that doesn't let it be set
    sp.set_volume(10)
    assert sp.player["volume"] == 80
print("ok  muziek terug op het oude volume", flush=True)
os._exit(0)
