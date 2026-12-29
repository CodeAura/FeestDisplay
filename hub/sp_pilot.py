"""Automodus: the Hub picks the games itself, one after another with a rest in between, so the host doesn't have to.

Off until the host switches it on. The host chooses which games may come and how busy it gets; everything still works by
hand: a game the host starts goes first, and Stoppen stops the Hub's game too. It only starts something with music on and
enough guests on the guest page, never over a notice, a break, the end or midnight on New Year's Eve.
Mixed into sp_party.Party, like sp_race and sp_pijl.
"""
import random
import time

import sp_pijl
import sp_race

LEVELS = {"calm": 25, "normal": 12, "busy": 5}          # minutes of rest between two games
FIRST_S = 60             # after switching on
JOIN_S = 25              # the games you sign up for: time to do so before the first round
GIVE_UP_S, GIVE_UP_SONG_S = 100, 480                    # no round came (nobody joined; no song with a year): another game
LINGER_S = 15            # the last result has left the screens (and the winner of the vote is in Hierna)
LONG_S = 25 * 60         # never longer than this with one game (or this per round, when the host wants many)
LONG_ROUND_S = 6 * 60
MAX_ROUNDS = 10
ROUND_SHOW_S = 15         # "Ronde 2 van 4" and "Laatste ronde" go to the screens
STAND_EVERY = 3          # the Tussenstand after every so many games
FORGET_S = 16 * 3600     # a Hub that stays on: tomorrow's party decides for itself
# game: (where its round is, rounds when calm / normal / busy, guests needed)
GAMES = {"quiz": ("round", (2, 3, 4), 2), "year": ("yround", (2, 3, 4), 2), "buzz": ("buzz", (1, 2, 3), 2),
         "nooit": ("nooit", (2, 3, 5), 3), "trivia": ("trivia", (3, 4, 6), 2), "wod": ("wod", (2, 3, 4), 2),
         "rad": ("rad", (1, 2, 3), 2), "tek": ("tek", (1, 2, 3), 3), "race": ("race", (1, 1, 2), 2),
         "pijl": ("pijl", (1, 2, 3), 2), "next": ("next", (1, 1, 1), 2)}
JOIN = ("wod", "rad", "tek", "race", "pijl")
SONG = ("quiz", "year", "buzz")
# Without the ones that need guests to do something in front of everybody: the host ticks those.
DEFAULT = ["quiz", "year", "nooit", "trivia", "rad", "tek", "race", "pijl", "next"]


class Pilot:
    def pilot_init(self):
        self.cfg.setdefault("pilot_on", False)
        self.cfg.setdefault("pilot_level", "normal")
        self.cfg.setdefault("pilot_endless", False)            # a game goes on until the host stops it
        self.cfg.setdefault("pilot_games", list(DEFAULT))
        self.pilot_told = None                                 # {on, at}: just switched by the host
        self.pilot_game = ""                                   # the game the Hub started, while it is on
        self.pilot_from, self.pilot_n, self.pilot_id, self.pilot_free = 0.0, 0, "", 0.0
        self.pilot_at = time.time() + FIRST_S                  # when the next one may start
        self.pilot_last, self.pilot_count, self.pilot_done, self.pilot_why = "", {}, 0, ""
        self.pilot_next = ""                                   # the one that comes, so the guests know
        self.pilot_round = None                                # {id, n, at}: this round of the game just began

    # ---------- the host ----------
    def pilot_set(self, on: bool, tell=True):
        """tell: the host did it, so the screens say it for a moment."""
        if bool(on) == bool(self.cfg.get("pilot_on")):
            return
        self.cfg["pilot_on"], self.cfg["pilot_since"] = bool(on), time.time()
        self.pilot_at, self.pilot_why = time.time() + FIRST_S, ""
        self.pilot_told = {"on": bool(on), "at": time.time()} if tell else None
        if not on:
            self._pilot_stop()

    def pilot_choose(self, games=None, level=None, rounds=None, endless=None):
        """rounds: {game: 1-10}, 0 for the number that goes with the level."""
        if isinstance(rounds, dict):
            own = dict(self.cfg.get("pilot_rounds") or {})
            for g, n in rounds.items():
                if g in GAMES and isinstance(n, int) and not isinstance(n, bool):
                    own.pop(g, None)
                    if n > 0:
                        own[g] = min(MAX_ROUNDS, n)
            self.cfg["pilot_rounds"] = own
        if isinstance(games, list):
            self.cfg["pilot_games"] = [g for g in GAMES if g in games]
        if isinstance(endless, bool):
            self.cfg["pilot_endless"] = endless
        if level in LEVELS:
            self.cfg["pilot_level"] = level
            if not self.pilot_game:   # busier: don't sit out the old, longer rest
                self.pilot_at = min(self.pilot_at, time.time() + LEVELS[level] * 60)

    def pilot_now(self) -> str:
        """The host doesn't want to wait. '' when done, else why not."""
        if not self.cfg.get("pilot_on"):
            return "Zet de automodus eerst aan."
        if self.pilot_game:
            return "Er loopt al een spel."
        self.pilot_at = 0.0
        return ""

    def pilot_enough(self):
        """The host has seen enough of this game: the usual rest, then the next one."""
        if self.pilot_game:
            self.pilot_done += 1
            self._pilot_stop()
            self.pilot_at = time.time() + LEVELS.get(self.cfg.get("pilot_level"), LEVELS["normal"]) * 60

    def pilot_rest(self, mins: int):
        """Quiet for a while (a speech, the cake), also when a game is on."""
        self._pilot_stop()
        self.pilot_at = time.time() + max(1, min(180, mins)) * 60

    # ---------- the game that is on ----------
    def _pilot_is_on(self, g: str) -> bool:
        return bool(getattr(self, g + "_on", False))

    def _pilot_stop(self):
        g, self.pilot_game, self.pilot_round = self.pilot_game, "", None
        if g and self._pilot_is_on(g):
            getattr(self, "set_" + g)(False)

    def _pilot_rounds(self, g: str) -> int:
        """0: no end, until the host says so."""
        if self.cfg.get("pilot_endless"):
            return 0
        return self._pilot_count(g)

    def _pilot_count(self, g: str) -> int:
        own = (self.cfg.get("pilot_rounds") or {}).get(g)
        if own:
            return own
        return GAMES[g][1][list(LEVELS).index(self.cfg.get("pilot_level") if self.cfg.get("pilot_level") in LEVELS else "normal")]

    def _pilot_look(self, g: str):
        """Count the rounds: each has its own id."""
        r = getattr(self, GAMES[g][0])
        if r and r["id"] != self.pilot_id:
            self.pilot_id = r["id"]
            self.pilot_n += 1
            self.pilot_round = {"id": r["id"], "n": self.pilot_n, "at": time.time()}

    def pilot_full(self, g: str) -> bool:
        """The Hub's own game has had its rounds: no new one."""
        if g != self.pilot_game:
            return False
        self._pilot_look(g)
        return self.pilot_n >= (self._pilot_rounds(g) or self.pilot_n + 1)

    def auto_mins(self, g: str) -> int:
        """"Volgende ronde" of this game: the host's slider, or right after each other when the Hub plays it."""
        if g == self.pilot_game:
            return 0 if self.pilot_full(g) or g in SONG else self.DIRECT
        return int(self.cfg.get(g + "_auto", 0) or 0)

    def judges_itself(self) -> bool:
        """No host to say whether it was right: they play along, or the Hub runs the game."""
        return bool(self.cfg.get("host_plays") or self.pilot_game)

    # ---------- which one ----------
    def pilot_cannot(self, g: str, vote: bool = True) -> str:
        """Why this game can't come now ("" when it can), for the dashboard."""
        if g == "race" and not sp_race.season():
            return "Alleen rond kerst"
        if g == "pijl" and not sp_pijl.season():
            return "Alleen rond oud en nieuw"
        if g == "next":
            return "Werkt alleen met Spotify" if not vote else "" if len(self.pool) >= 4 else "Kies eerst een afspeellijst bij Muziek"
        return ""

    def _pilot_pick(self, here: int, vote: bool) -> str:
        """The next game. It stays the same until it starts, or can't come any more."""
        can = [g for g in self.cfg.get("pilot_games", []) if g in GAMES and here >= GAMES[g][2] and not self.pilot_cannot(g, vote)
               and not (self.next_on and g in ("next", "quiz"))]   # the host's own vote stays; the quiz would switch it off
        if len(can) > 1:
            can = [g for g in can if g != self.pilot_last]
        if self.pilot_next not in can:
            least = min((self.pilot_count.get(g, 0) for g in can), default=0)
            self.pilot_next = random.choice([g for g in can if self.pilot_count.get(g, 0) == least]) if can else ""
        return self.pilot_next

    def pilot_tick(self, busy=False, music=True, vote=True) -> None:
        """Every second, after games_auto. busy: a notice, a break, the end; vote: the Hub can queue a song."""
        now = time.time()
        if not self.cfg.get("pilot_on"):
            return
        if now - self.cfg.get("pilot_since", now) > FORGET_S:
            return self.pilot_set(False, tell=False)
        rest = LEVELS.get(self.cfg.get("pilot_level"), LEVELS["normal"]) * 60
        here = sum(1 for t in self.guests_seen.values() if now - t < self.GUEST_ACTIVE_S)
        g = self.pilot_game
        if g:
            if not self._pilot_is_on(g):          # the host stopped it, or started another one
                self.pilot_game, self.pilot_round, self.pilot_at = "", None, now + rest
                return
            self._pilot_look(g)
            if busy or self._screen_busy(now):
                self.pilot_free = now
                return
            long = now - self.pilot_from
            of = self._pilot_rounds(g)
            if of and self.pilot_n >= of:
                if now - self.pilot_free < LINGER_S:
                    return
                self.pilot_done += 1
                self._pilot_stop()
                self.pilot_at = now + rest
                if self.pilot_done % STAND_EVERY == 0 and len(self.scores) > 1:
                    self.show_winner("stand")
            elif of and (here == 0 or long > max(LONG_S, of * LONG_ROUND_S)) or not self.pilot_n and long > (GIVE_UP_SONG_S if g in SONG else GIVE_UP_S):
                self._pilot_stop()
                self.pilot_at = now + min(rest, 120)
            return
        if self.games_on():
            self.pilot_why, self.pilot_at = "host", max(self.pilot_at, now + min(rest, 300))
            return
        if busy or self._screen_busy(now):
            self.pilot_why, self.pilot_at = "busy", max(self.pilot_at, now + 45)
            return
        g = self._pilot_pick(here, vote)
        self.pilot_why = "music" if not music else "" if g else "guests" if here < 3 else "games"
        if self.pilot_why or now < self.pilot_at:
            return
        self.pilot_next = ""
        getattr(self, "set_" + g)(True)
        if not self._pilot_is_on(g):
            self.pilot_at = now + 60
            return
        self.pilot_game, self.pilot_last, self.pilot_from, self.pilot_free = g, g, now, now
        self.pilot_n, self.pilot_id = 0, ""
        self.pilot_count[g] = self.pilot_count.get(g, 0) + 1
        if g in JOIN:
            setattr(self, g + "_next", now + JOIN_S)

    def pilot_guest(self):
        """For the guest page: which game comes and in how many seconds (0: once the reason in why is over).
        None while a game is on, or when nothing will come."""
        if not self.cfg.get("pilot_on") or self.pilot_game or self.pilot_why == "games" or self.games_on():
            return None
        if not self.pilot_next and self.pilot_why != "guests":
            return None
        return {"game": self.pilot_next, "why": self.pilot_why, "left": max(0, int(self.pilot_at - time.time())),
                "rounds": self._pilot_rounds(self.pilot_next) if self.pilot_next else 0}

    def pilot_screen(self, now: float) -> dict:
        if self.pilot_game:
            self._pilot_look(self.pilot_game)   # a round that began this very second, so its title can say it is the last
        r, of = self.pilot_round, self._pilot_rounds(self.pilot_game) if self.pilot_game else 1
        return {"ronde": {"id": r["id"], "game": self.pilot_game, "n": r["n"], "of": of}} if r and of != 1 and now - r["at"] < ROUND_SHOW_S else {}

    def pilot_admin(self, vote=True) -> dict:
        on = bool(self.cfg.get("pilot_on"))
        return {"on": on, "level": self.cfg.get("pilot_level", "normal"), "games": self.cfg.get("pilot_games", []), "mins": LEVELS,
                "cannot": {g: self.pilot_cannot(g, vote) for g in GAMES}, "game": self.pilot_game if on else "",
                "n": self.pilot_n, "of": self._pilot_rounds(self.pilot_game) if self.pilot_game else 0,
                "at": int(self.pilot_at * 1000) if on and not self.pilot_game else 0, "why": self.pilot_why,
                "next": self.pilot_next if on and not self.pilot_game else "",
                "endless": bool(self.cfg.get("pilot_endless")), "rounds": {g: self._pilot_count(g) for g in GAMES}, "own": sorted(self.cfg.get("pilot_rounds") or {}), "max": MAX_ROUNDS}
