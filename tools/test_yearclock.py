"""Test for the clock at the top of the screens that counts down to the new year: in December, with the New Year decoration, and only when it is on.

    python3 tools/test_yearclock.py
"""
import datetime
import os
import pathlib
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402

at = lambda *a: datetime.datetime(*a).timestamp()  # noqa: E731
with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    hub.cfg["decor"] = "kerst"
    assert hub.yearclock(at(2026, 12, 23, 12)) is None        # another decoration: no clock
    hub.cfg["decor"] = "oudnieuw"
    y = hub.yearclock(at(2026, 12, 23, 12))
    assert y["year"] == 2027 and y["at"] - y["now"] == 8.5 * 86400 * 1000, y
    assert hub.yearclock(at(2026, 12, 31, 23, 59, 59))["year"] == 2027
    assert hub.yearclock(at(2027, 1, 1)) is None and hub.yearclock(at(2026, 11, 30, 23, 59)) is None
    assert hub.party.admin()["yearclock"] is True
    assert hub.admin("party", {"yearclock": False})[0] == 200 and hub.yearclock(at(2026, 12, 23)) is None
    assert hub.party.admin()["yearclock"] is False
    assert "yearclock" in hub.screen_poll({"id": "tv-een", "name": "tv"}, "192.168.1.9")[1]
print("ok  aftelklok in december", flush=True)
os._exit(0)
