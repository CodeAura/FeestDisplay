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
    assert hub._sound_vol(over=True) == 576   # guests' fireworks: louder still
    assert hub.admin("party", {"sound_follow": False, "sound_vol": 5})[0] == 200 and vol() == 387.5
    assert hub.admin("party", {"sound_loud": False})[0] == 200 and vol() == 5 and hub._sound_vol(over=True) == 900   # over the music, though the sounds are soft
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

L = H.Hub._ny_level
assert [round(L(x), 3) for x in (200, 120, 90, 60, 1, 0, -9, -10)] == [1, 1, .8, .6, .6, .6, .6, 1]


def night(hub, sp, speed=400, start=-125, stop=None):
    """New Year's Eve at high speed: every volume that was set, with the seconds after midnight."""
    at, t0, out = 1798758000.0, time.time(), []
    clock = lambda: at + start + (time.time() - t0) * speed   # noqa: E731
    sp._call = lambda m, path, **k: (out.append((round(clock() - at), int(path.split("=")[1]))), (204, None))[1]
    hub.newyear = lambda: {"at": round(at * 1000), "now": 0, "year": 2027} if abs(clock() - at) <= 120 else None
    hub.NY_STEP = 2 / speed
    while clock() < at + 135:
        with hub.lock:
            hub._midnight_music(clock)
        if stop and clock() - at > stop:
            break
        time.sleep(1 / speed)
    return out


hub._save = lambda: None   # its folder is gone by now
hub.acct, hub.music = (lambda: True), (lambda: {"playing": True, "title": "x"})
hub.duck_orig, sp.player["volume"] = None, 80
v = night(hub, sp)
time.sleep(0.1)
down = [x for t, x in v if t < 0]
assert down == sorted(down, reverse=True) and len(down) > 12 and max(a - b for a, b in zip([80] + down, down)) <= 6, v   # slowly, without a jump
assert 48 in [x for t, x in v if -66 < t < -50] and not [x for t, x in v if -50 < t < 9], v                            # low, and it stays there
assert v[-1][1] == 80 and 9 < v[-1][0] < 30 and sp.player["volume"] == 80 and "ny_vol" not in hub.cfg and not hub.ny_ride and hub.duck_orig is None, v
n = len(v)
hub.cfg.pop("ny_done")
v = night(hub, sp, stop=-40)                                               # the Hub stops in the last minute ...
hub.cfg_was = dict(hub.cfg); assert hub.cfg["ny_vol"][1] == 80
hub._duck(0.1, 0.1); time.sleep(0.05); assert sp.player["volume"] == 48     # a notice doesn't touch it
assert vol() == 64                                                         # and the screens' sounds stay as loud
hub.spotify.player = sp.player; hub.ny_ride = False; time.sleep(0.1)         # (the old Hub's thread stops)
assert sp.player["volume"] == 48
hub.cfg.update(ny_vol=hub.cfg_was["ny_vol"]); hub.cfg.pop("ny_done", None)
v = night(hub, sp, start=-30)                                              # ... and starts again: still back to 80
time.sleep(0.1)
assert v[-1][1] == 80 and min(x for t, x in v) >= 48 and "ny_vol" not in hub.cfg, v
hub.cfg.pop("ny_done"); hub.cfg["duck_on"] = False
assert night(hub, sp) == [] and sp.player["volume"] == 80                  # switched off in the dashboard
hub.cfg["duck_on"] = True; hub.cfg.pop("ny_done", None)
at, t0 = 1798758000.0, time.time()                                         # begun exactly at two minutes, when the level is still 1
clock = lambda: at - 120 + max(0, time.time() - t0 - .3) * 100             # noqa: E731
hub.newyear, hub.NY_STEP = (lambda: {"at": round(at * 1000), "now": 0, "year": 2027}), 0.02
with hub.lock:
    hub._midnight_music(clock)
time.sleep(0.2); assert hub.ny_ride and "ny_done" not in hub.cfg
time.sleep(0.9); assert sp.player["volume"] == 48
time.sleep(1.5); assert sp.player["volume"] == 80 and not hub.ny_ride
print("ok  muziek zakt langzaam naar middernacht", flush=True)

del hub.newyear
hub.cfg.update(duck_on=True, decor="oudnieuw")
hub.screens_on = lambda: []
sent.clear(); sp._call = lambda m, path, **k: (sent.append(int(path.split("=")[1])), (204, None))[1]
assert "scherm" in hub.ny_demo_set(True)
hub.screens_on = lambda: ["a"]
real = hub.newyear()                                                       # (only on New Year's Eve itself)
if not real and not hub._near_midnight():
    assert hub.ny_demo_set(True) == "" and hub.newyear()["demo"] and 118 < hub.ny_demo - time.time() <= 120
    assert hub._ha_state()["ny"] == 0
    hub.NY_STEP = 0.02; time.sleep(0.02)                                    # (its midnight is rounded up to a whole ms; the Hub tries every second)
    with hub.lock:
        hub._midnight_music()
    time.sleep(0.3)
    assert hub.yearclock()["demo"] and hub.ny_ride
    hub._ny_level = lambda left: 0.6; time.sleep(0.6)
    low = sp.player["volume"]
    assert low == 48, sent                                                  # the music goes down with the preview ...
    hub.ny_demo_set(False); time.sleep(0.6)
    assert hub.newyear() is None and sp.player["volume"] == 80 and not hub.ny_ride, sent   # ... and comes back when it is stopped
    hub.ny_demo = time.time() - 60; assert hub.yearclock() is None           # midnight and the maker's message: no clock
    hub.ny_demo -= 56; y = hub.yearclock(); assert (y is None) == (time.localtime().tm_mon != 12) and not (y or {}).get("demo")   # and then it is back
    hub.ny_demo = 0.0
    hub.cfg["decor"] = "kerst"
    assert "Oud & nieuw" in hub.ny_demo_set(True)
hub.cfg["decor"], hub.ny_demo = "oudnieuw", 0.0
at = time.mktime((2027, 1, 1, 0, 0, 0, 0, 0, -1))
assert [hub._countdown(at + x) for x in (-301, -299, 0, 114, 126)] == [False, True, True, True, False]   # no welcome show then
hub.cfg["decor"] = "kerst"; assert not hub._countdown(at)
print("ok  voorbeeld van het aftellen", flush=True)
os._exit(0)
