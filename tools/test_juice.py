"""juicewrld.io as the music source (hub/sp_juice.py): which song counts, the right version, and which of the Hub's
functions work with it. Without Windows, without the site. Run: python3 tools/test_juice.py"""
import pathlib
import sys
import tempfile
import time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "hub"))
import feestdisplay_hub as H  # noqa: E402
import sp_dj  # noqa: E402
import sp_juice  # noqa: E402


def row(title="Forever", artist="JuiceTheKidd", playing=True, pos=60000, length=283300, at=None, app="msedgewebview2.exe"):
    return {"app": app, "title": title, "artist": artist, "playing": playing, "pos": pos, "length": length,
            "at": time.time() * 1000 if at is None else at}


# ---- which of the players on this PC
assert sp_juice.pick([row(artist="Iemand anders"), row(artist="Juice WRLD", app="Spotify.exe")]) is None
assert sp_juice.pick([row("Oud", playing=False, at=9e15), row("Nu")])["title"] == "Nu", "what plays goes before what is paused"
assert sp_juice.pick([row(artist="Marshmello & Juice WRLD")]), "together with others too"
assert sp_juice.pick([]) is None

# ---- the version with this length
SONGS = [{"id": "a", "title": "Forever", "duration": {"seconds": 117}, "hasLyrics": True},
         {"id": "b", "title": "Forever", "duration": {"seconds": 283}, "hasLyrics": True, "era": "JUTE",
          "cover": "https://juicewrld.io/art/" + "0" * 40 + ".jpg", "dates": {"released": {"date": "2015-02-08"}}}]
sp_juice._get = lambda path: {"data": SONGS}
d = sp_juice.details("Forever", 283300)
assert (d["album"], d["year"], d["lrc"]) == ("JUTE", 2015, "https://juicewrld.io/api/v1/songs/b/lyrics?format=lrc"), d
assert sp_juice.details("Forever", 200000) == {}, "no version of this length: nothing rather than the wrong one"
assert sp_juice.cover("../../geheim") is None and sp_juice.cover("x.jpg") is None

# ---- the reader
sp_juice.platform.system = lambda: "Windows"
sp_juice.Juice.load = lambda self: None   # no PowerShell in a test
sp_dj.search = lambda text: []
with tempfile.TemporaryDirectory() as tmp:
    hub = H.Hub(pathlib.Path(tmp), ROOT / "web", 0)
    code, out = hub.admin("source", {"source": "juicewrld"})
    assert code == 200 and out["dj"]["site"] == "juicewrld.io" and not out["dj"]["name"], out

    def play(*rows):
        hub.dj.reader.hear(list(rows))
        hub.dj.reader.hear(list(rows))
        hub.dj.refresh()
        return hub.music()

    hub.dj.reader.hear([row()])
    hub.dj.refresh()
    assert hub.music() is None, "a new song counts from the second time it is seen"
    m = play(row())
    assert (m["title"], m["duration"], m["playing"]) == ("Forever", 283300, True) and 60000 <= m["progress"] < 62000, m
    assert m["lrc"].endswith("/b/lyrics?format=lrc") and m["lyrics"]
    assert not hub.music_paused()
    assert 199000 <= play(row(pos=200000))["progress"] < 202000, "a seek"
    m = play(row(playing=False, pos=90000, at=0))
    assert not m["playing"] and m["progress"] == 90000 and hub.music_paused(), "a pause stands still"
    first = play(row())["id"]
    assert play(row(length=117000))["id"] != first, "another version is another song"
    screen = hub.screen_poll({"id": "scherm-1", "name": "tv", "kind": "pc"}, "127.0.0.1")[1]
    assert screen["dj"] is None and screen["spotify"] and screen["site"] == "juicewrld.io" and screen["jam"] == ""

    # ---- the 999-stand: on by default, with the decoration over it, and only with this source
    see = lambda: hub.screen_poll({"id": "scherm-1", "name": "tv", "kind": "pc"}, "127.0.0.1")[1]
    hub.admin("party", {"decor": "kerst"})
    assert see()["nine"] and see()["decor"] == "kerst"
    assert hub.guest_state("g-test-0001")["nine"], "the guest page turns purple too"
    hub.admin("party", {"nine_on": False})
    assert not see()["nine"] and see()["decor"] == "kerst" and hub.party.admin()["nine_on"] is False
    assert not hub.guest_state("g-test-0001")["nine"]
    hub.admin("party", {"nine_on": True})
    hub.dj.kind = "spotify"
    assert not see()["nine"] and see()["decor"] == "kerst"
    hub.dj.kind = "juicewrld"
    # Not before the first song is in; between two songs it stays, and half a minute without one ends it.
    playing, hub.dj.player = hub.dj.player, None
    assert not see()["nine"] and see()["decor"] == "kerst", "just started: no song yet"
    hub.dj.player = playing
    assert see()["nine"] and see()["decor"] == "kerst"
    hub.dj.player = {**playing, "title": ""}
    assert see()["nine"], "between two songs"
    hub.dj.nine_at -= 31
    assert not see()["nine"] and see()["decor"] == "kerst"
    hub.dj.player = playing
    # Every decoration goes over it, and with New Year the countdown and its fireworks.
    for theme in ("oudnieuw", "koningsdag", "carnaval", "halloween", "verjaardag", "kerst"):
        hub.admin("party", {"decor": theme})
        assert see()["nine"] and see()["decor"] == theme
    assert hub.waiting()["dj"] is True, "the phone's widget: no music buttons that can't work"

    # ---- the Hub's functions
    for game in ("quiz", "year", "buzz", "nooit", "trivia", "wod", "rad", "tek"):
        code, out = hub.admin(game, {"on": True})
        assert code == 200, (game, out)
        play(row("Forever", length=283300))
        play(row("Forever " + game, length=283300))
        if game in ("quiz", "year", "buzz"):
            assert {"quiz": hub.party.round, "year": hub.party.yround, "buzz": hub.party.buzz_on}[game], game
        hub.admin(game, {"on": False})
    for action, b in (("requests", {"on": True}), ("next", {"on": True}), ("party", {"vote_on": True}), ("media", {"cmd": "next"}),
                      ("end", {"last": "vote"}), ("bigpause", {"last": "vote"})):   # these need Spotify's queue or a DJ
        code, out = hub.admin(action, b)
        assert code == 400 and "juicewrld.io" in out["error"], (action, out)
    assert not hub.party.next_on and not hub.cfg.get("req_on") and not hub.cfg.get("vote_on")
    assert hub._music_stop(fade=True) == [], "the Hub can't stop this music"
    assert hub.admin("notice", {"text": "Pizza!"})[0] == 200
    assert hub.admin("break", {"min": 5, "minutes": 5})[0] == 200
    hub.admin("break-clear", {})
    play(row())
    assert hub.admin("end", {"last": "now"})[0] == 200 and hub.end["phase"] == "last", "waits for this song to end"

    # ---- nothing plays, and away from Windows
    assert play() is None and not hub.dj.player_err
    hub.dj.reader.heard = 0
    hub.dj.refresh()
    assert "Windows" in hub.dj.player_err

    # ---- a Hub on a server: a Windows PC passes the music on
    sp_juice.platform.system = lambda: "Linux"
    assert hub.admin("source", {"source": "juicewrld"})[0] == 200
    assert "Windows-pc" in hub.dj.player_err
    A, B, song = "a" * 32, "b" * 32, {"title": "Forever", "artist": "Juice WRLD", "playing": True, "duration": 283300, "progress": 5000}

    def send(song, pc=A):
        out = hub.juice_in(pc, {"name": "Laptop", "song": song})
        hub.dj.refresh()
        return out, hub.music()

    out, m = send(song)
    assert out == (200, {"want": True}), out
    assert (m["title"], m["playing"], m["duration"]) == ("Forever", True, 283300) and 5000 <= m["progress"] < 6500 and m["lrc"]
    assert hub.admin_state()["dj"]["via"] == "Laptop"
    assert send({**song, "title": "Wishing Well"}, B)[1]["title"] == "Forever", "two PCs playing: the first one stays"
    assert send({**song, "playing": False})[1]["title"] == "Wishing Well", "until it pauses"
    send(None, B)
    assert send({**song, "artist": "Iemand anders"})[1] is None, "only this artist, from another PC too"
    assert not hub.dj.player_err, "the PC is there, nothing plays"
    for i in range(20):
        send(None, f"{i:032x}")
    assert len(hub.dj.reader.remote) == 5, "a flood of PCs"
    assert hub.juice_in("kort", {})[0] == 400

    # ---- the sending side, over the network
    import functools
    hub.dj.setup()
    srv = H.http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H.HubHandler, hub))
    H.threading.Thread(target=srv.serve_forever, daemon=True).start()
    s = sp_juice.Sender(lambda keep: f"127.0.0.1:{srv.server_port}", "Laptop 2")
    assert s.step() == 1 and s.reader and not hub.dj.reader.remote, "the Hub wants it: start reading"
    s.reader.hear([row("Lost My Mind")])
    s.reader.hear([row("Lost My Mind")])
    sp_juice.platform.system = lambda: "Windows"   # the PC reads ...
    s.step()
    sp_juice.platform.system = lambda: "Linux"     # ... and the server shows
    hub.dj.refresh()
    assert hub.music()["title"] == "Lost My Mind"
    hub.admin("source", {"source": "spotify"})
    assert s.step() == 10 and s.reader is None, "another source: it stops reading"
    srv.shutdown()
    srv.server_close()
    assert s.step() == 10
    assert sp_juice.Sender(lambda keep: "", "x").step() == 30, "no Hub found"

    # ---- a PC with a Hub of its own goes along the other Hubs on the network
    sys.path.insert(0, str(ROOT / "desktop"))
    import sp_find
    sp_find.own_addresses = lambda: ["10.0.0.5"]
    sp_find.broadcast = lambda: {"10.0.0.5:8770": "van mij", "10.0.0.8:8770": "server"}
    sp_find.scan = lambda: {"10.0.0.9:8770": "docker"}
    o = sp_find.Others(8770)
    assert {o(False), o(False)} == {"10.0.0.8:8770", "10.0.0.9:8770"}
    assert o(True) == o(True) == o.at, "while one takes the music, no other"
    hub.stop()
print("ok: juicewrld.io")
