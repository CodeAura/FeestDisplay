"""Tests for the Verrassing (hub/sp_surprise.py): nobody sees it beforehand, it starts once, and the song lands with the name.

    python3 tools/test_surprise.py
"""
import base64
import json
import os
import pathlib
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402
import sp_surprise as S  # noqa: E402

JPG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"x" * 40).decode()
SONG = {"uri": "spotify:track:abcdefghij0123456789", "title": "Lang zal ze leven", "artist": "Feestband", "art": "https://i.scdn.co/x"}
real = time.time
with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), ROOT / "web", 0)
    act = lambda **b: hub.admin("surprise", b)  # noqa: E731
    poll = lambda: hub.screen_poll({"id": "tv-een", "name": "tv"}, "192.168.1.9")[1]  # noqa: E731

    # Setting ready: what is wrong is said, and only what is sent changes.
    assert act(play=True)[0] == 400 and act(text="Hoi")[0] == 400 and act(name="  ")[0] == 400
    assert act(name="Sanne", photo="data:image/jpeg;base64,AAAA")[0] == 400 and not hub.sur.ready()
    assert act(name="  Sanne   de Vries ", text="Van harte!", kind="jarig", photo=JPG)[0] == 200
    pid = hub.cfg["surprise"]["photo"]
    assert hub.cfg["surprise"]["name"] == "Sanne de Vries" and (hub.photo_dir / (pid + ".jpg")).is_file()
    assert act(name="Sanne")[0] == 200 and hub.cfg["surprise"]["photo"] == pid and hub.cfg["surprise"]["text"] == "Van harte!"
    assert act(name="Sanne", song={"uri": "spotify:track:x&y"})[0] == 400 and act(name="Sanne", time="25:00")[0] == 400
    assert act(name="Sanne", song=SONG)[0] == 200
    assert act(photo=JPG)[0] == 200 and not (hub.photo_dir / (pid + ".jpg")).exists()   # another photo: the old one is gone
    pid = hub.cfg["surprise"]["photo"]
    print("ok  klaarzetten", flush=True)

    # Nobody sees it: not the album, not the screens, not the guests.
    out = json.dumps([poll(), hub.album, hub.album_for(admin=True)[0], hub.party.screen(hub.now_ms())])
    assert "Sanne" not in out and pid not in out and "Lang zal" not in out and poll()["surprise"] is None
    assert "Sanne" not in json.dumps(hub.guest_state("g-0123456789"), default=str)
    print("ok  niemand ziet het vooraf", flush=True)

    # Starting: only with a screen on, only once, and it can be stopped before anything shows.
    hub.screens.clear()
    assert "geen scherm" in act(play=True)[1]["error"]
    poll()
    assert act(play=True)[0] == 200
    s = poll()["surprise"]
    assert s["name"] == "Sanne" and s["photo"] == pid and 3000 < s["at"] - hub.now_ms() <= 4000 and s["song"] is False
    assert act(play=True)[0] == 400 and act(name="Daan")[0] == 400
    assert act(stop=True)[0] == 200 and poll()["surprise"] is None and hub.sur.ready()
    print("ok  starten en stoppen", flush=True)

    # The song: after the requests that already waited, and those come back.
    calls, sp, queue = [], hub.spotify, ["spotify:track:een", "spotify:track:twee"]
    sp.linked = lambda: True
    sp.player = {"title": "x", "playing": True, "volume": None, "at": real()}

    def call(m, path, **k):
        if path == "/me/player/queue":
            return 200, {"queue": [{"uri": u} for u in queue + ["spotify:track:lijst"]]}
        if path.startswith("/me/player/queue?uri="):
            queue.append(path.split("=", 1)[1].replace("%3A", ":"))
            calls.append((hub.now_ms(), "queue", queue[-1]))
        elif path == "/me/player/next":
            calls.append((hub.now_ms(), "next", queue.pop(0)))
        return 204, None
    sp._call = call
    assert act(play=True)[0] == 200
    at = hub.sur.now["at"]
    assert poll()["surprise"]["song"] is True
    time.sleep(S.LEAD_S + S.SONG_S + 1.6)
    assert [c[1:] for c in calls] == [("queue", SONG["uri"]), ("next", "spotify:track:een"), ("next", "spotify:track:twee"),
                                      ("next", SONG["uri"]), ("queue", "spotify:track:een"), ("queue", "spotify:track:twee")], calls
    assert calls[0][0] >= at and abs(calls[3][0] - at - S.SONG_S * 1000) < 700, (calls[3][0] - at)
    assert not hub.sur.err and hub.sur.active()
    act(stop=True)
    # Spotify says no: the show goes on, the dashboard says why.
    sp._call = lambda m, path, **k: (404, None)
    poll()
    assert act(play=True)[0] == 200
    hub.sur._song(hub.sur.gen, hub.now_ms() / 1000 - 9, SONG["uri"])
    assert "Het nummer lukte niet" in hub.sur.err and hub.sur.active()
    act(stop=True)
    print("ok  het nummer valt met de naam", flush=True)

    # At a time: not during a game, not without a screen, once, and not half an evening late.
    clock = [real()]
    time.time = lambda: clock[0]
    act(name="Sanne", song=None, time=time.strftime("%H:%M", time.localtime(clock[0] + 600)))
    when = hub.cfg["surprise"]["when"]
    assert 500 < when - clock[0] <= 600
    hub.sur.tick(False)
    assert not hub.sur.active()
    clock[0] = when + 5
    hub.sur.tick(False)
    assert not hub.sur.active()      # nobody would see it
    poll()
    hub.sur.tick(True)
    assert not hub.sur.active()      # a game is on
    hub.sur.tick(False)
    assert hub.sur.active() and not hub.cfg["surprise"]["when"]
    clock[0] += 60
    hub.sur.tick(False)
    assert not hub.sur.active() and poll()["surprise"] is None
    act(name="Sanne", time=time.strftime("%H:%M", time.localtime(clock[0] + 120)))
    clock[0] += 120 + S.LATE_S + 90
    poll()
    hub.sur.tick(False)
    assert not hub.sur.active() and "ging voorbij" in hub.sur.err and hub.sur.ready()
    noon = time.mktime((2026, 12, 31, 23, 50, 0, 0, 0, -1))
    assert time.localtime(S.next_time("00:15", noon))[:5] == (2027, 1, 1, 0, 15) and S.next_time("x", noon) == 0
    print("ok  op een vaste tijd", flush=True)

    # Away with it: the photo too. And a file from outside can't put something odd in it.
    assert act(clear=True)[0] == 200 and not hub.sur.ready() and not (hub.photo_dir / (pid + ".jpg")).exists()
    hub.cfg["surprise"] = "raar"
    assert hub.sur.admin_state()["name"] == "" and act(play=True)[0] == 400
    print("ok  wissen", flush=True)

    # A surprise of the host's own: only what we know goes to the screens, the rest falls back to the first choice.
    hub.cfg.pop("surprise", None)
    with hub.lock:
        assert not hub.sur.save({"name": "Sem", "kind": "eigen", "own": {"zin": " Wie  wint? ", "kop": "K" * 99, "ding": "hoed", "kleur": "<b>", "lied": ["x"]}})
    own = hub.sur.admin_state()["own"]
    assert own == {"zin": "Wie wint?", "kop": "K" * 40, "ding": "hoed", "kleur": "feest", "lied": "feest"}, own
    print("ok  eigen verrassing", flush=True)
os._exit(0)
