"""Checks DJ Mode (hub/sp_dj.py and sp_key.py) without a DJ: a made-up VirtualDJ on a port, and the key lookup.

    python3 tools/test_dj.py
"""
import http.server
import pathlib
import sys
import tempfile
import threading
import time
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "hub"))
import sp_dj  # noqa: E402
import sp_key  # noqa: E402

sp_dj.itunes = lambda term, n=8: [   # no internet in a test
    {"trackName": "Iets anders", "artistName": "Iemand", "artworkUrl100": "x"},
    {"trackName": "Zomeravond", "artistName": "De Voorbeelden", "artworkUrl100": "https://a/100x100bb.jpg",
     "collectionName": "Zomer", "releaseDate": "1998-06-01T00:00:00Z", "trackId": 1}]

# ---- titles
assert sp_dj.simple("Zomeravond (Extended Mix) [Clean]") == "Zomeravond"
assert sp_dj.simple("Zomeravond (Live in Utrecht)") == "Zomeravond (Live in Utrecht)"
assert sp_dj.details("De Voorbeelden", "Zomeravond (Extended Mix)") == {"art": "https://a/600x600bb.jpg", "album": "Zomer", "year": 1998}
assert sp_dj.details("Een ander", "Zomeravond") == {}
assert sp_dj.vdj_address("http://192.168.1.20:8080/query") == "192.168.1.20:8080"
assert sp_dj.vdj_address("een adres; rm") == ""

# ---- VirtualDJ
DECK = {"get_title": "Zomeravond (Extended Mix)", "get_artist": "De Voorbeelden", "play": "on", "get_time 'elapsed'": "61000",
        "get_songlength": "214.5", "get_key": "Am", "get_bpm": "124.0"}


class Fake(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)["script"][0]
        ok = self.headers.get("Authorization") == "Bearer geheim"
        self.send_response(200 if ok else 401)
        self.end_headers()
        self.wfile.write(DECK[q.removeprefix("deck master ")].encode() if ok else b"")

    def log_message(self, *a):
        pass


srv = http.server.HTTPServer(("127.0.0.1", 0), Fake)
threading.Thread(target=srv.serve_forever, daemon=True).start()
cfg = {"source": "virtualdj", "vdj_address": f"127.0.0.1:{srv.server_port}", "vdj_password": "geheim"}
dj = sp_dj.DJ(cfg)
dj.refresh()
p = dj.player
assert (p["title"], p["artist"], p["playing"], p["duration"], p["progress"], p["year"]) == \
    ("Zomeravond", "De Voorbeelden", True, 214500, 61000, 1998), p
assert "geheim" not in str(dj.admin())
cfg["vdj_password"] = "fout"
dj.setup()
dj.refresh()
assert "wachtwoord" in dj.player_err and not dj.player["title"]

with tempfile.TemporaryDirectory() as d:   # no plugin: VirtualDJ's own tracklist
    d = pathlib.Path(d)
    (d / "History").mkdir()
    (d / "History" / "tracklist.txt").write_text("VirtualDJ History 2026/12/14\n------\n20:30 : A - B\n20:34 : De Voorbeelden - Zomeravond\n", "utf-8")
    v = sp_dj.VirtualDJ()
    v.folders = lambda: [d]
    assert v.tracklist()["title"] == "Zomeravond" and v.tracklist()["artist"] == "De Voorbeelden"
print("ok  VirtualDJ")

# ---- key and tempo (sp_key.py)

for text, cam, name in [("Am", "8A", "Am"), ("C", "8B", "C"), ("8A", "8A", "Am"), ("1m", "8A", "Am"), ("D", "10B", "D"),
                        ("F# minor", "11A", "F#m"), ("Bbm", "3A", "Bbm"), ("12B", "12B", "E"), ("Db", "3B", "Db"), ("A#m", "3A", "Bbm")]:
    assert sp_key.show(sp_key.parse(text)) == {"key": name, "cam": cam}, (text, sp_key.show(sp_key.parse(text)))
assert all(sp_key.show(sp_key.parse(c)) ["cam"] == c for c in [f"{n}{l}" for n in range(1, 13) for l in "AB"])
assert sp_key.parse("") is None and sp_key.parse("13A") is None and sp_key.parse("H") is None and sp_key.show(None) == {}
assert sp_key.fits("8A", "8A") and sp_key.fits("8A", "9A") and sp_key.fits("12A", "1A") and sp_key.fits("8A", "8B")
assert not sp_key.fits("8A", "10A") and not sp_key.fits("8A", "9B") and not sp_key.fits("", "8A")
assert sp_key.same_song("De Voorbeelden feat. Sanne", "Zomeravond (Extended Mix)", "De Voorbeelden", "Zomeravond - Remastered 2011")
assert not sp_key.same_song("De Voorbeelden", "Zomeravond (Live in Utrecht)", "De Voorbeelden", "Zomeravond")
assert not sp_key.same_song("Een ander", "Zomeravond", "De Voorbeelden", "Zomeravond")
lib = sp_key.library([("De Voorbeelden", "Zomeravond (Extended Mix)", "8A", 124.0), ("Iemand", "Iets", None, 0)])
assert sp_key.in_library(lib, "De Voorbeelden", "Zomeravond") == ((9, True), 124)
assert sp_key.in_library(lib, "Iemand", "Iets") == (None, 0) and sp_key.in_library(lib, "X", "Nee") is None

with tempfile.TemporaryDirectory() as d:   # VirtualDJ's database.xml: tempo as seconds per beat
    f = pathlib.Path(d) / "database.xml"
    f.write_text('<?xml version="1.0"?><VirtualDJ_Database Version="8"><Song FilePath="C:\\\\m\\\\a.mp3">'
                 '<Tags Author="De Voorbeelden" Title="Zomeravond" /><Scan Bpm="0.483871" Key="Am" /></Song>'
                 '<Song FilePath="C:\\\\m\\\\Stadslichten - Neonlicht.mp3"><Scan Bpm="0.5" Key="8B" /></Song></VirtualDJ_Database>', "utf-8")
    assert list(sp_dj.VirtualDJ.songs(f)) == [("De Voorbeelden", "Zomeravond", "Am", 124.0), ("Stadslichten", "Neonlicht", "8B", 120.0)]

calls = []
sp_key.online = lambda artist, title: calls.append(title) or ((2, False), 123)
on = sp_key.Online()
assert on.get("A", "B") == (False, None)
for _ in range(50):
    if on.get("A", "B")[0]:
        break
    time.sleep(0.02)
assert on.get("A", "B") == (True, ((2, False), 123)) and calls == ["B"]
print("ok  toonsoort")

# ---- the DJ writes to the host; urgent also to the helpers
import json  # noqa: E402
import sp_party  # noqa: E402

p = sp_party.Party({"host": "Mike", "cohosts_on": True, "cohosts": ["Sanne"]})
helper, guest = "voter-sanne-01", "voter-daan-001"
p.names.update({helper: "Sanne", guest: "Daan"})
for v in (helper, guest):
    p.seen(v)
    p.guest(v)
assert p.claim_answer(sp_party.sp_hosts.key(helper), True) == ""   # the host says: that is Sanne
assert p.helpers_here() == ["Sanne"] and p.dj_say("  ", False)
assert p.dj_say("Kom je even?", False) == "" and p.dj_say("Stroom valt uit!", True) == ""
calm, urgent = p.dj_msgs
assert [c["text"] for c in p.dj_calls(helper)] == ["Stroom valt uit!"] and p.dj_calls(guest) == []   # calm: the host only
assert not p.dj_coming(guest, urgent["id"]) and not p.dj_coming(helper, calm["id"]) and p.dj_coming(helper, urgent["id"])
assert p.dj_calls(helper) == [] and [m["by"] for m in p.admin()["dj_msgs"]] == [[], ["Sanne"]]       # the host still sees it
assert helper not in json.dumps(p.admin()["dj_msgs"])
assert p.dj_answer(urgent["id"], True, " Ik kom  eraan ") and urgent["reply"] == "Ik kom eraan" and not p.dj_answer(urgent["id"], False) and p.dj_answer(calm["id"], False)
assert p.admin()["dj_msgs"] == [] and [m["answer"] for m in p.dj_msgs] == ["no", "ok"]
assert not any(p.dj_say("x", False) for _ in range(10)) and p.dj_say("x", False)
print("ok  bericht naar de host")
