"""Tests for the Automodus (hub/sp_pilot.py: the Hub picks the games) and requests approved by itself (hub/sp_wish.py).

    python3 tools/test_pilot.py
"""
import datetime
import pathlib
import random
import sys
import tempfile
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import demo_hub as D  # noqa: E402

H, P = D.H, D.H.sp_party
Pilot, Wish = P.sp_pilot, P.sp_wish
clock = [datetime.datetime(2026, 10, 10, 21, 0).timestamp()]
time.time = lambda: clock[0]     # an evening passes in a second
random.seed(7)
P.sp_race.season = P.sp_pijl.season = lambda now=None: False
GUESTS = {f"g-{c * 10}": n for c, n in zip("abcd", ("Sanne", "Daan", "Noor", "Lisa"))}


def party(on=True, **cfg):
    p = P.Party(dict(cfg))
    p.names.update(GUESTS)
    p.set_pool("Feest", [{"id": f"s{i}", "uri": f"spotify:track:s{i}", "title": f"Lied {i}", "artist": f"Band {i}"} for i in range(30)])
    p.pilot_set(on)
    return p


def evening(p, secs, guests=GUESTS, busy=False, music=True, vote=True, join=True):
    """Second by second, as the Hub does: [(start, end, game, rounds)]."""
    log, was, song0 = [], "", clock[0]
    for _ in range(secs):
        clock[0] += 1
        for v in guests:
            p.guests_seen[v] = clock[0]
            if join:
                for g in ("rad", "wod", "tek", "race", "pijl"):
                    if getattr(p, g + "_on"):
                        getattr(p, g + "_in").add(v)
        n = int((clock[0] - song0) // 200)
        p.on_song(f"x{int(song0)}-{n}", f"Hit {n}", f"Artiest {n}", 1990 + n % 30)
        p.next_due(200 - (clock[0] - song0) % 200)
        if p.wod and p.wod_live():
            p.wod_choose(p.wod["voter"], "done" if p.wod["choice"] else "truth")
        p.games_auto(busy)
        p.pilot_tick(busy, music, vote)
        assert len(p.games_on()) <= 1, p.games_on()
        if p.pilot_game != was:
            if was:
                log[-1][1] = clock[0]
            if p.pilot_game:
                log.append([clock[0], 0, p.pilot_game, 0])
            was = p.pilot_game
        if was:
            log[-1][3] = p.pilot_n
    return log


assert not evening(party(on=False), 7200), "speelt terwijl het uit staat"
for level, low, high in (("calm", 6, 10), ("normal", 9, 17), ("busy", 14, 34)):
    p = party(pilot_level=level)
    log = evening(p, 4 * 3600)
    done = [x for x in log if x[1]]
    assert low <= len(done) <= high, (level, len(done))
    rest = Pilot.LEVELS[level] * 60
    for a, b in zip(done, done[1:]):
        assert a[2] != b[2], "twee keer hetzelfde"
        assert b[0] - a[1] >= min(rest, 120), (level, a, b)
    short = [x for x in done if x[3] != Pilot.GAMES[x[2]][1][list(Pilot.LEVELS).index(level)]]
    assert not short, (level, short)
    assert max(b - a for a, b, *_ in done) < Pilot.LONG_S
    assert len({x[2] for x in log}) >= 6, "te weinig afwisseling"
    print(f"ok  {level}: {len(done)} spellen in 4 uur:", " ".join(x[2] for x in log))

p = party()
assert p.screen(int(clock[0] * 1000))["auto"]                 # the island says so, for a minute
clock[0] += 61
assert "auto" not in (p.screen(int(clock[0] * 1000)) or {})
p.pilot_set(False)
assert p.screen(int(clock[0] * 1000))["auto"]["on"] is False   # ... and that it went off
p.pilot_set(True)
assert p.screen(int(clock[0] * 1000))["auto"]
assert not evening(p, 1800, guests={}) and not evening(p, 900, guests=list(GUESTS)[:1]) and p.pilot_why == "guests"
assert not evening(p, 1800, music=False) and p.pilot_why == "music"
assert not evening(p, 1800, busy=True)                      # a notice, a break, the end, midnight
assert evening(p, 120)                                      # and then it goes on
print("ok  wacht op gasten, muziek en een vrij scherm")

p = party(pilot_games=["trivia", "nooit"])
evening(p, 75)
g = p.pilot_game
assert g and not p.pilot_full(g)
getattr(p, "set_" + g)(False)                               # Stoppen by the host
assert not evening(p, 600) and not p.games_on()
p.set_bingo(True)                                           # the host's own game goes first, however long it takes
assert not evening(p, 3600) and p.pilot_why == "host" and p.bingo
p.set_bingo(False)
assert evening(p, 900)
p.pilot_rest(30)
assert not p.games_on() and not evening(p, 1700) and evening(p, 200)
p.pilot_set(False)
assert not p.games_on() and p.pilot_now() and not evening(p, 3600)
p.pilot_set(True)
assert p.pilot_now() == "" and evening(p, 3) and p.pilot_now()
print("ok  de host gaat voor: stoppen, eigen spel, rust, uit en meteen")

p = party(pilot_games=["trivia", "nooit"])
p.pilot_choose(rounds={"trivia": 7, "nooit": 1, "quiz": 99, "onzin": 3, "rad": True})
assert p.cfg["pilot_rounds"] == {"trivia": 7, "nooit": 1, "quiz": 10}
said, seen = [], set()
was_tick = p.pilot_tick
def watch(*a):
    before = p.pilot_guest()
    was_tick(*a)
    now, g = p.pilot_guest(), p.pilot_game
    if g and before and before["game"]:
        said.append((before["game"], g))
        assert before["left"] <= 1 and now is None
    if g:
        assert now is None
    elif before and now and before["game"] and now["game"]:
        assert before["game"] == now["game"], "het volgende spel verandert onderweg"
    r = (p.screen(int(clock[0] * 1000)) or {}).get("ronde")
    if r:
        assert r["game"] == g == "trivia" and r["n"] == p.pilot_n and r["of"] == 7
        seen.add((r["id"], r["n"]))
p.pilot_tick = watch
ran = evening(p, 4 * 3600)
log = [x for x in ran if x[1]]
assert len(said) >= len(log) > 4 and all(a == b for a, b in said), said
assert all(x[3] == {"trivia": 7, "nooit": 1}[x[2]] for x in log), log
assert len(seen) == sum(x[3] for x in ran if x[2] == "trivia"), (seen, ran)                # every round once, never with a single round
p.pilot_choose(rounds={"trivia": 0})
assert p.pilot_admin()["rounds"]["trivia"] == 4 and p.pilot_admin()["own"] == ["nooit", "quiz"]
p.pilot_set(False)
assert p.pilot_guest() is None and p.guest("g-a")["soon"] is None
p = party(pilot_games=["trivia"], pilot_endless=True)
log = evening(p, 2 * 3600)
assert len(log) == 1 and p.pilot_n > 40 and p.pilot_game == "trivia", log       # "tot ik stop zeg"
assert p.pilot_admin()["of"] == 0 and p.pilot_admin()["endless"] and p.pilot_admin()["rounds"]["trivia"] == 4
p.pilot_enough()
assert not p.games_on() and not evening(p, 11 * 60) and evening(p, 120)       # the usual rest, then the next one
p.pilot_choose(endless=False)
n = p.pilot_n
evening(p, 600)
assert not p.pilot_game and p.pilot_n <= 5
print("ok  eigen rondes, het volgende spel klopt, elke ronde wordt gemeld, en doorspelen tot de host stopt")

p = party(pilot_games=["rad"])
assert len(evening(p, 3600, join=False)) >= 3 and not p.rad     # nobody joins: it gives up and tries again later
p = party(pilot_games=[])
assert not evening(p, 1800) and p.pilot_why == "games"
p = party(pilot_games=["next"])
log = evening(p, 3600)
assert log and all(x[2] == "next" for x in log) and not evening(p, 1800, vote=False)
p = party(pilot_games=["quiz", "next"])
p.set_next(True)
assert not evening(p, 1800) and p.next_on                  # the host's own vote stays on
p = party()
clock[0] += 17 * 3600
evening(p, 2)
assert not p.cfg["pilot_on"] and "auto" not in (p.screen(int(clock[0] * 1000)) or {})   # not the next day, quietly
p = party(pilot_games=["buzz"])
evening(p, 300)
assert p.judges_itself() and p.admin()["self_judge"] and not p.admin()["host_plays"]
print("ok  niemand doet mee, geen spel gekozen, stemmen, de volgende dag en de Hub kijkt na")

# ---------- requests ----------
real = [{"trackName": "Last Christmas", "artistName": "Wham!", "primaryGenreName": "Pop", "releaseDate": "1984-12-03"},
        {"trackName": "Last Christmas (Remix)", "artistName": "Wham!", "primaryGenreName": "Pop", "releaseDate": "2019-01-01"},
        {"trackName": "Summer", "artistName": "Calvin Harris", "primaryGenreName": "Dance", "releaseDate": "2014-01-01"},
        {"trackName": "Bloed", "artistName": "André Hazes", "primaryGenreName": "Rock", "releaseDate": "2003-01-01"},
        {"trackName": "Bloed", "artistName": "André Hazes", "primaryGenreName": "Pop", "releaseDate": "2003-01-01"},
        {"trackName": "Bloed", "artistName": "André Hazes", "primaryGenreName": "Pop", "releaseDate": "2003-01-01"}]
wham, summer, hazes = ({"title": t, "artist": a} for t, a in (("Last Christmas", "Wham!"), ("Summer", "Calvin Harris"), ("Bloed", "André Hazes")))
fit = lambda th, t, pool=(): Wish.fits(th, t, pool, lambda q: real)  # noqa: E731
assert fit("kerst", wham) and fit("80", wham) and fit("90", wham) is False and fit("dance", summer) and fit("kerst", summer) is False
assert fit("rock", hazes) is False and fit("", summer) and fit("80", {"title": "Onbekend", "artist": "Niemand"}) is None
assert fit("list", wham, [{"artist": "Queen"}, {"artist": "Wham!, George Michael"}]) and fit("list", summer, [{"artist": "Queen"}]) is False
assert fit("list", summer) is None and fit("kerst", summer, [{"artist": "Calvin Harris"}])   # the playlist's artists always


def down(q):
    raise OSError


assert Wish.fits("dance", summer, (), down) is None        # no internet: the host decides
print("ok  het thema")

with tempfile.TemporaryDirectory() as d:
    hub = D.H.Hub(pathlib.Path(d), pathlib.Path("web"), 0)
    queued, sp = [], D.sp_spotify if hasattr(D, "sp_spotify") else H.sp_spotify
    hub.spotify = D.FakeSpotify(hub.cfg, lambda: None, 0)
    hub.spotify.queue = queued.append
    Wish._look = lambda q: real
    ask = lambda v, t, a, **k: (hub.found_uris.update({"spotify:track:" + t: {"uri": "spotify:track:" + t, "title": t, "artist": a, **k}}),  # noqa: E731
                                hub.guest_action("request", {"voter": v, "name": GUESTS[v], "uri": "spotify:track:" + t}) if hasattr(hub, "guest_action") else None)[1]
    A, B, C, E = GUESTS
    hub.admin("requests", {"on": True, "auto": True, "theme": "kerst", "max": 2, "clean": True})

    def go(v, t, a, **k):
        clock[0] += 31
        return ask(v, t, a, **k)[1]
    r = go(A, "Last Christmas", "Wham!")
    assert r["ok"] and queued == ["spotify:track:Last Christmas"] and "wachtrij" in r["msg"], r
    assert not go(B, "Last Christmas", "Wham!")["ok"]                       # twice the same
    assert not go(B, "Jingle Bells", "Iemand", explicit=True)["ok"] and not go(B, "Jingle Bells", "Iemand", secs=3600)["ok"]
    r = go(B, "Summer", "Calvin Harris")
    assert r["ok"] and "host" in r["msg"] and len(queued) == 1 and [x["title"] for x in hub.party.admin()["reqs"]] == ["Summer"]
    hub.admin("requests", {"refuse": True})
    assert not go(C, "Bloed", "André Hazes")["ok"] and len(hub.party.admin()["reqs"]) == 1
    assert go(A, "Kerstlied een", "X")["ok"] and not go(A, "Kerstlied twee", "Y")["ok"] and len(queued) == 2   # two an hour
    clock[0] += 3600
    assert go(A, "Kerstlied twee", "Y")["ok"] and len(queued) == 3

    def no(uri):
        raise sp.SpotifyError("geen")
    hub.spotify.queue = no
    assert "host" in go(E, "Santa Baby", "Z")["msg"] and len(hub.party.admin()["reqs"]) == 2
    hub.admin("requests", {"auto": False})
    assert "host" in go(E, "Kerstlied drie", "Q")["msg"] and len(hub.party.admin()["reqs"]) == 3
    assert hub.party.cfg["req_on"]                                         # a setting never switches requests off
    st = hub.admin("pilot", {"on": True, "level": "busy", "games": ["quiz", "onzin"]})[1]["pilot"]
    assert st["on"] and st["level"] == "busy" and st["games"] == ["quiz"]
print("ok  verzoeken vanzelf goedgekeurd, met grenzen")
