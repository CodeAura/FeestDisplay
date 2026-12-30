"""Test for a Hub on a server that runs on UTC: the new year begins at midnight in the Netherlands, not at one o'clock.

    python3 tools/test_tijdzone.py
"""
import os
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
CODE = """
import sys, time, datetime, tempfile, pathlib
sys.path.insert(0, sys.argv[1] + "/hub")
import feestdisplay_hub as H
H.home_time()
hub = H.Hub(pathlib.Path(tempfile.mkdtemp()), pathlib.Path(sys.argv[1]) / "web", 0); hub.cfg["decor"] = "oudnieuw"
now = 1798672807                                      # 30 December 2026, 23:20:07 UTC
print(round(hub.yearclock(now)["at"] / 1000) - now, time.localtime(now).tm_mday, time.localtime(1782900000).tm_hour, hub._countdown(1798757940), hub.party.ready_at(1798757940), flush=True)
import os; os._exit(0)
"""


def run(tz):
    env = {k: v for k, v in os.environ.items() if k != "TZ"}
    return subprocess.run([sys.executable, "-c", CODE, str(ROOT)], env=dict(env, TZ=tz), capture_output=True, text=True, timeout=60).stdout.split()


if hasattr(__import__("time"), "tzset"):              # not on Windows: there it always knows
    dutch = ["85193", "31", "12", "True", "1798758000.0"]
    assert run("") == dutch, run("")                  # nobody said where: UTC becomes Dutch time, summer time too
    assert run("CET-1CEST,M3.5.0,M10.5.0/3") == dutch
    assert run("UTC0")[:2] == ["88793", "30"]         # asked for: it stays
print("ok  tijdzone van een server", flush=True)
