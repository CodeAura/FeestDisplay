"""Tests for a source per screen: the party on Spotify, one screen on VirtualDJ and one on juicewrld.io, at the same time.

    python3 tools/test_sources.py
"""
import http.server
import pathlib
import sys
import tempfile
import threading
import time
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import demo_hub as D  # noqa: E402

H = D.H
H.sp_dj.itunes = lambda term, n=8, **more: []   # no internet in a test
DECK = {"get_title": "Platenlied", "get_artist": "Sanne", "play": "on", "get_time 'elapsed'": "61000", "get_songlength": "214.5",
        "get_key": "Am", "get_bpm": "124.0"}


class Fake(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)["script"][0]
        self.send_response(200)
        self.end_headers()
        self.wfile.write(DECK[q.removeprefix("deck master ")].encode())

    def log_message(self, *a):
        pass


srv = http.server.HTTPServer(("127.0.0.1", 0), Fake)
threading.Thread(target=srv.serve_forever, daemon=True).start()
VDJ = f"127.0.0.1:{srv.server_port}"

with tempfile.TemporaryDirectory() as d:
    hub = H.Hub(pathlib.Path(d), D.ROOT / "web", 0)
    hub.spotify = D.FakeSpotify(hub.cfg, lambda: None, 0)
    hub.httpd = True                       # the sources are followed while the Hub runs
    hub.spotify.refresh()
    main = hub.spotify.player["title"]
    poll = lambda sid: hub.screen_poll({"id": sid, "name": sid, "v": "9"}, "127.0.0.1")[1]  # noqa: E731
    title = lambda sid: (poll(sid)["music"] or {}).get("title")  # noqa: E731

    def wait(ok):
        for _ in range(60):
            hub.spotify.refresh()
            if ok():
                return True
            time.sleep(.1)

    for sid in ("woonkamer", "djhoek", "zolder"):
        assert title(sid) == main and poll(sid)["dj"] is None
    assert not hub.extra
    hub.party.set_quiz(True)
    hub.party.song = ""                    # the round starts with the next song

    # one screen on the DJ, the rest goes on with Spotify
    assert not hub.set_source({"source": "spotify", "screens": {"djhoek": "virtualdj", "onbekend": "virtualdj"}, "address": VDJ, "dj": "DJ Sanne"})
    assert hub.cfg["src_screens"] == {"djhoek": "virtualdj"} and set(hub.extra) == {"virtualdj"}
    assert wait(lambda: title("djhoek") == "Platenlied"), poll("djhoek")["music"]
    a, b = poll("djhoek"), poll("woonkamer")
    assert a["dj"]["name"] == "DJ Sanne" and not a["jam"] and not a["nine"] and "quiz" not in (a["party"] or {})
    assert b["music"]["title"] == main and b["dj"] is None and b["party"]["quiz"]
    assert hub.src is hub.spotify and hub.acct() and hub.party.song == hub.spotify.player["id"]   # the games go with the party
    adm = {x["id"]: x for x in hub.admin_state()["screens"]} if hasattr(hub, "admin_state") else {}
    assert not adm or adm["djhoek"]["src"] == "virtualdj" and not adm["woonkamer"]["src"]

    # and a third one on juicewrld.io, with the 999 look only there
    pc = "a" * 32
    assert hub.juice_in(pc, {})[1] == {"want": False}
    assert not hub.set_source({"source": "spotify", "screens": {"djhoek": "virtualdj", "zolder": "juicewrld"}, "address": VDJ})
    assert set(hub.extra) == {"virtualdj", "juicewrld"} and hub.juice_in(pc, {})[1] == {"want": True}
    assert poll("zolder")["site"] == "juicewrld.io" and poll("zolder")["music"] is None and not poll("woonkamer")["site"]

    # the party goes to the DJ: that screen just goes with it, and a screen set to Spotify stays there
    assert not hub.set_source({"source": "virtualdj", "screens": {"zolder": "", "woonkamer": "spotify"}, "address": VDJ})
    assert set(hub.extra) == {"spotify"} and hub.dj.on
    assert wait(lambda: title("woonkamer") == main) and title("zolder") == title("djhoek") == "Platenlied"
    assert poll("woonkamer")["dj"] is None and poll("woonkamer")["spotify"]

    # a DJ computer that doesn't answer: only that screen notices
    assert not hub.set_source({"source": "spotify", "screens": {"woonkamer": ""}, "address": VDJ})
    assert not hub.set_source({"source": "spotify", "screens": {"djhoek": "virtualdj"}, "address": "127.0.0.1:9"})
    assert wait(lambda: hub.extra["virtualdj"].player_err) and title("woonkamer") == main and not title("djhoek")

    # all screens the same again; forgetting a screen forgets its source
    assert not hub.set_source({"source": "spotify", "every": True})
    assert not hub.extra and not hub.cfg["src_screens"] and title("djhoek") == main
    assert "adres" in hub.set_source({"source": "spotify", "screens": {"djhoek": "virtualdj"}, "address": "een adres; rm"})
    assert not hub.cfg["src_screens"]
    hub.httpd = None
    hub.party.set_quiz(False)
time.sleep(.2)
assert not [t for t in threading.enumerate() if t.name.startswith("hub-source-") and not t.daemon]
print("ok  een bron per scherm: Spotify, VirtualDJ en juicewrld.io tegelijk")
