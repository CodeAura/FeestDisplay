"""Checks DJ Mode (hub/sp_dj.py) without a DJ: a made-up VirtualDJ on a port, and a rekordbox-like database.

    python3 tools/test_dj.py

The database check needs SQLCipher to make the encrypted test file (pip install sqlcipher3-wheels) and is skipped
without it; the AES check always runs on Windows and macOS.
"""
import datetime
import http.server
import pathlib
import platform
import sys
import tempfile
import threading
import time
import urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "hub"))
import sp_dj  # noqa: E402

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
        "get_songlength": "214.5"}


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

# ---- AES (NIST SP 800-38A, F.2.6)
if platform.system() in ("Darwin", "Windows"):
    run = sp_dj.aes_cbc()(bytes.fromhex("603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4"))
    iv, data = bytes(range(16)), bytes.fromhex("f58c4c04d6e5f1ba779eabfb5f7bfbd69cfc4e967edb808d679f777bc6702c7d")
    for _ in range(2):   # twice: the call may not change the key or the IV
        assert run(iv, data).hex() == "6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e51"
    print("ok  AES")

# ---- rekordbox
try:
    from sqlcipher3 import dbapi2 as cipher
except ImportError:
    cipher = None
    print("--  rekordbox-database overgeslagen (geen sqlcipher3)")
if cipher and platform.system() in ("Darwin", "Windows"):
    now = lambda ago: (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=ago)).strftime("%Y-%m-%d %H:%M:%S.000 +00:00")
    with tempfile.TemporaryDirectory() as d:
        f = pathlib.Path(d) / "master.db"
        db = cipher.connect(str(f))
        db.execute(f"PRAGMA key='{sp_dj.RB_KEY.decode()}'")
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("PRAGMA wal_autocheckpoint=0")
        db.executescript("CREATE TABLE djmdSongHistory (ID, HistoryID, ContentID, TrackNo, created_at);"
                         "CREATE TABLE djmdContent (ID, Title, ArtistID, Length); CREATE TABLE djmdArtist (ID, Name);")
        db.executemany("INSERT INTO djmdContent VALUES (?,?,?,200)", [(str(i), f"Nummer {i}", "1") for i in range(5000)])
        db.execute("INSERT INTO djmdArtist VALUES ('1', 'De Voorbeelden')")
        db.execute("INSERT INTO djmdSongHistory VALUES ('a','1','7',1,?)", (now(300),))
        db.commit()
        db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        r = sp_dj.Rekordbox(f)
        before = f.read_bytes()
        assert r.read()["title"] == "Nummer 7"
        db.execute("INSERT INTO djmdSongHistory VALUES ('b','1','4999',2,?)", (now(5),))   # only in the log
        db.commit()
        assert (pathlib.Path(d) / "master.db-wal").stat().st_size > 0
        assert r.read()["title"] == "Nummer 4999", r.last
        assert f.read_bytes() == before, "de Hub schreef in de database"
        db.execute("DELETE FROM djmdSongHistory")
        db.execute("INSERT INTO djmdSongHistory VALUES ('c','1','3',1,?)", (now(3600),))
        db.commit()
        assert r.read() is None   # an hour ago: nothing plays
        wrong = sp_dj.Rekordbox(f, b"x" * 64)
        try:
            wrong.read()
            raise SystemExit("een verkeerde sleutel gaf geen fout")
        except sp_dj.DJError:
            pass
        db.close()
    print("ok  rekordbox")
