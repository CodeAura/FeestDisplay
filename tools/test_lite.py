"""Tests for the light mode: what a screen reports, and the host's choice per screen.

    python3 tools/test_lite.py
"""
import json
import os
import pathlib
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402

with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    poll = lambda sid, **q: hub.screen_poll({"id": sid, "name": sid, **q}, "192.168.1.9")[1]  # noqa: E731
    shown = lambda sid: next(s["lite"] for s in hub.admin_state()["screens"] if s["id"] == sid)  # noqa: E731
    pick = lambda **b: hub.admin("screen", b)[0]  # noqa: E731
    assert poll("tv-een", kind="tv", lite="1")["lite"] is None and shown("tv-een") is True      # the screen decides
    assert poll("pc-een", lite="0")["lite"] is None and shown("pc-een") is False
    poll("oud-scherm")
    assert shown("oud-scherm") is None                                                          # an older screen: no switch
    assert pick(id="tv-een", lite=False) == 200
    assert poll("tv-een", kind="tv", lite="1")["lite"] is False and shown("tv-een") is False    # at once, not after the next poll
    assert pick(id="pc-een", lite=True) == 200 and poll("pc-een", lite="0")["lite"] is True
    assert pick(id="bestaat-niet", lite=True) == 404
    assert pick(id="pc-een", name="Bar") == 200 and shown("pc-een") is True                      # a new name keeps it
    assert json.loads((pathlib.Path(d) / "hub.json").read_text())["lite"] == {"tv-een": False, "pc-een": True}
    # Off for more than a minute: out of the dashboard by itself, and back with its own name and choice.
    hub.screens["pc-een"]["seen"] -= H.GONE_S + 1
    adm = hub.admin_state()
    assert [x["id"] for x in adm["screens"] if x["id"] == "pc-een"] == [] and adm["had_screens"] is True
    poll("pc-een", lite="0")
    back = next(x for x in hub.admin_state()["screens"] if x["id"] == "pc-een")
    assert back["name"] == "Bar" and back["lite"] is True, back
    for v in (None, -1, 101, "50", True, 5.5):   # the volume slider: only a whole number from 0 to 100 reaches Spotify
        assert hub.admin("media", {"cmd": "volume", "vol": v})[0] == 400, v
    assert pick(id="pc-een", forget=True) == 200 and poll("pc-een", lite="0")["lite"] is None
print("ok  lichte stand", flush=True)
os._exit(0)   # the Hub's own look on the internet may still be busy: Python crashes when it ends in the middle of that
