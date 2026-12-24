"""Tests for Home Assistant: the events of the games and the guests, and what a rest_command may do (/api/ha/...).

    python3 tools/test_ha.py
"""
import json
import pathlib
import sys
import tempfile
import time
import urllib.error
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import demo_hub as D  # noqa: E402

H = D.H
H.sp_spotify.Spotify = D.FakeSpotify
fired = []
H.sp_lights.Lights.fire = lambda self, kind, data=None, test=False: fired.append((kind, data or {}))
data = pathlib.Path(tempfile.mkdtemp())
(data / "hub.json").write_text(json.dumps({"pin": "1234", "pin_chosen": True, "source": "spotify", "name": "Test", "welcome_auto": False}))
hub = H.Hub(data, D.ROOT / "web", 8795)
hub.party.cfg.update(req_on=True, msg_on=True)
p = hub.party


def look():
    """One look, as the Hub does every second: the events it sends."""
    fired.clear()
    hub._ha_events()
    return list(fired)


def kinds():
    return [k for k, _ in look()]


look()
assert look() == []                                                # nothing happened: nothing to tell

# Guests: a request and a message
p.request("v1", "Mila", {"uri": "spotify:track:abc", "title": "Zomeravond", "artist": "De Voorbeelden"})
p.message("v1", "Mila", "Hallo allemaal")
assert look() == [("verzoek", {"name": "Mila", "title": "Zomeravond", "artist": "De Voorbeelden"}),
                  ("bericht", {"name": "Mila", "text": "Hallo allemaal", "photo": False, "wait": True})]
p.request("v2", "Tom", {"uri": "spotify:track:def", "title": "Nachtbus", "artist": "X"})
assert look() == [("verzoek", {"name": "Tom", "title": "Nachtbus", "artist": "X"})]
p.reqs[-1]["state"] = "ok"
p.on_song("def", "Nachtbus", "X")
assert ("verzoek_speelt", {"name": "Tom", "title": "Nachtbus", "artist": "X"}) in look()

# PubQuiz: on, a question, the result once, then off
p.set_trivia(True)
ev = look()
assert [k for k, _ in ev] == ["spel_aan", "vraag"] and ev[1][1]["game"] == "pubquiz" and ev[1][1]["question"], ev
p.trivia_answer("v1", "Mila", pick=p.trivia["right"])
p.trivia["until"] = time.time() - 1
p.screen(int(time.time() * 1000))
ev = look()
assert ev[0][0] == "uitslag" and ev[0][1]["right"] == 1 and ev[0][1]["answers"] == 1 and ev[0][1]["answer"], ev
assert look() == []
p.trivia_ask()
assert kinds() == ["vraag"]
p.trivia_ask()                                                     # replaced before its time was up: no result
assert kinds() == ["vraag"]
p.set_trivia(False)
assert look() == [("spel_uit", {"game": "pubquiz"})]

# Ik heb nog nooit
p.set_nooit(True); look()
p.nooit["until"] = time.time() - 1
ev = look()
assert ev[0][0] == "uitslag" and ev[0][1]["percent"] is None and ev[0][1]["question"].startswith("Ik heb nog nooit "), ev

# Rad van fortuin
p.set_rad(True)
p.guests_seen.update(v1=time.time(), v2=time.time())
p.rad_join("v1", "Mila", True); p.rad_join("v2", "Tom", True); look()
assert p.rad_spin() == ""
assert kinds() == ["rad_draait"]
p.rad["land"] = time.time() - 0.1
p.rad["oi"] = next(i for i, o in enumerate(p.rad["outs"]) if o[0] == "Regel")
ev = look()
assert ev[0][0] == "rad_uitslag" and ev[0][1]["name"] in ("Mila", "Tom") and ev[0][1]["outcome"] == "Regel", ev
assert p.rad_rule(p.rad["voter"], "Niet wijzen")["ok"]
assert look()[0] == ("rad_regel", {"name": p.rad["name"], "text": "Niet wijzen"})

# Snelle ronde
p.set_buzz(True, "Zomeravond"); look()
p.buzz["open_at"] = 0
p.buzzer("v2", "Tom")
assert look() == [("buzzer", {"name": "Tom"})]
p.buzz_verdict(True)
ev = look()
assert ("uitslag", {"game": "snelle_ronde", "name": "Tom", "answer": "Zomeravond"}) in ev, ev

# Waarheid of durven, and a new leader
p.set_wod(True); p.wod_join("v1", "Mila", True); look()
p.wod_pick()
assert look() == [("aan_de_beurt", {"game": "waarheid_of_durven", "name": "Mila"})]
p.wod_choose("v1", "dare")
p.wod_verdict(False)
assert look() == [("uitslag", {"game": "waarheid_of_durven", "name": "Mila", "done": False})]
p.set_tek(True); p.tek_join("v1", "Mila", True); look()
p.tek_pick()
assert look() == [("aan_de_beurt", {"game": "tekenen_en_raden", "name": "Mila"})]
p.tek_choose("v1", 0)
assert look() == []                                                # the word is not in the events while it is drawn
p.tek["until"] = time.time() - 1
p.games_auto()
assert look() == [("uitslag", {"game": "tekenen_en_raden", "name": "Mila", "answer": p.tek["word"], "right": 0})]
p.add_points("v1", "Mila", 500, "wod")
assert look() == [("koploper", {"name": "Mila"})]

# Raad het nummer and Raad het jaar
p.set_quiz(True); p.on_song("s9", "Titel", "Artiest", 1999); look()
p.round["until"] = 0
assert look() == [("uitslag", {"game": "raad_het_nummer", "answer": "Titel", "artist": "Artiest", "right": 0})]
p.set_year(True, "Titel", 1999); look()
p.yround["until"] = 0
assert look() == [("uitslag", {"game": "raad_het_jaar", "answer": 1999, "answers": 0})]
p.set_year(False); look()
print("ok  events")

# ---------- Home Assistant controls the Hub, over HTTP as a rest_command does ----------
hub.start()


def do(what, body=None, key=None):
    req = urllib.request.Request(f"http://127.0.0.1:8795/api/ha/{what}", data=json.dumps(body or {}).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "X-FeestDisplay-Key": key or hub.cfg["ha_key"]})
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.load(e)


assert do("welkomstshow", key="fout")[0] == 401
assert hub.welcome_at == 0
assert do("welkomstshow") == (200, {"ok": True}) and hub.welcome_at
for bad in ("pin", "backup.zip", "party", "spotify-unlink", "lights", "bestaat-niet"):   # only what HA_DO names
    assert do(bad, {"pin": "9999"})[0] == 404, bad
assert hub.cfg["pin"] == "1234" or hub.pin_ok("1234", "127.0.0.1")
p.guests_seen.update(v1=time.time(), v2=time.time())
assert do("rad_draaien") == (200, {"ok": True}) and p.rad and p.games_on() == ["rad"]
assert do("rad_draaien")[0] == 400                                 # it still spins
assert do("pubquiz_vraag") == (200, {"ok": True}) and p.trivia["q"] and p.games_on() == ["trivia"]
assert do("pubquiz_vraag", {"text": "Wie is de jarige?"})[0] == 200 and p.trivia["q"] == "Wie is de jarige?"
assert do("spel_aan", {"game": "ik_heb_nog_nooit"})[0] == 200 and p.games_on() == ["nooit"]
assert do("spel_uit", {"game": "ik_heb_nog_nooit"})[0] == 200 and p.games_on() == []
assert do("spel_aan", {"game": "x"})[0] == 400
assert do("spel_aan", {"game": "bingo"})[0] == 400                 # no playlist yet: the dashboard's own reason
assert do("melding", {"text": "Taart", "style": "party", "seconds": 5, "targets": ["x"]})[0] == 200
assert hub.notice["text"] == "Taart" and hub.notice["targets"] != ["x"]
assert do("melding_weg")[0] == 200 and hub.notice is None
assert do("versiering", {"decor": "kerst", "welcome_text": "nee"})[0] == 200 and hub.cfg["decor"] == "kerst" and not hub.cfg.get("welcome_text")
assert do("versiering", {"decor": "x"})[0] == 400
assert do("pauze", {"minutes": 5})[0] == 200 and hub.brk["minutes"] == 5
assert do("pauze_stoppen")[0] == 200 and hub.brk is None
for m in ("muziek_pauze", "muziek_aan", "volgend_nummer", "tussenstand", "winnaar"):
    assert do(m)[0] == 200, m
y = hub.ha_yaml()
assert hub.cfg["ha_key"] in y and "{{ doe }}" in y and "to_json" in y
old = hub.cfg["ha_key"]
assert hub.admin("ha-key", {})[1]["yaml"] != y and do("melding_weg", key=old)[0] == 401 and do("melding_weg")[0] == 200
try:
    import yaml
    r = yaml.safe_load(y)["rest_command"]["feestdisplay"]
    assert r["method"] == "post" and r["url"].endswith("/api/ha/{{ doe }}") and r["payload"].startswith("{{ (data") and r["headers"]["X-FeestDisplay-Key"] == old
except ImportError:
    pass
hub.stop()
print("ok  bediening")

# ---------- the Android app: what waits for the host ----------
p.reqs, p.msgs, p.req_last, p.msg_last = [], [], {}, {}
p.request("v1", "Mila", {"uri": "spotify:track:abc", "title": "Zomeravond", "artist": "De Voorbeelden"})
p.message("v2", "Tom", "Hoi")
w = hub.waiting()["items"]
assert [(i["kind"], i["title"], i["text"]) for i in w] == [
    ("request", "Mila vraagt een nummer aan", "Zomeravond van De Voorbeelden"), ("message", "Tom stuurt een bericht", "Hoi")], w
assert hub.admin("message", {"id": w[1]["id"], "ok": False})[0] == 200 and len(hub.waiting()["items"]) == 1
fake, hub.spotify = hub.spotify, type("Spotify", (), {"player": None})()   # only what the real one has, before its first look
assert hub.waiting()["now"] == {"title": "", "artist": "", "playing": False}
hub.spotify = fake
w = hub.waiting()
assert w["now"]["title"] and w["now"]["playing"] is True
assert w["busy"] is False and set(w["now"]) == {"title", "artist", "playing"} and not w["brk"] and not w["wifi_big"], w
assert hub.admin("nooit", {"on": True})[0] == 200 and hub.admin("nooit", {"ask": True})[0] == 200 and hub.waiting()["busy"] is True   # a round: hush
assert hub.admin("nooit", {"on": False})[0] == 200 and hub.waiting()["busy"] is False
assert hub.admin("break", {"minutes": 10, "music": False, "targets": []})[0] == 200 and hub.waiting()["brk"] is True
assert hub.admin("break-clear", {})[0] == 200 and hub.waiting()["brk"] is False
print("ok  app")
