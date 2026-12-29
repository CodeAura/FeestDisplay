"""De Pakjesrace: a game for Christmas only. Everyone who joined taps their phone, and on the screens the sleighs race
to the finish.

It exists from 19 to 27 December by the Hub's own date, whatever decoration the host chose. Outside those days
it can't be started, no page shows it, and one that is still on stops by itself (race_tick)."""
import datetime
import time
import uuid

READY_S = 10         # the start line: join until the very start
RACE_S = 30          # nobody at the finish by then: the furthest wins
SHOW_S = 12          # the result on the screens
GOAL = 150           # taps to the finish
MAX_RATE = 14        # taps a second that count: two quick thumbs, not a script
LANES = 16           # more don't fit on a TV; who raced least goes first
POINTS = (100, 60, 30)


def season(now=None) -> bool:
    """19 to 27 December, the days of the Christmas decoration. On every other day the game doesn't exist."""
    d = datetime.date.fromtimestamp(time.time() if now is None else now)
    return d.month == 12 and 19 <= d.day <= 27


class Race:
    """Part of sp_party.Party."""

    def race_init(self):
        self.race_on = False
        self.race_in = set()     # voters who signed up
        self.race_turns = {}     # voter -> races tonight
        self.race = None         # {id, go, until, done (when the result leaves, or 0), runners [{voter, name, n, at, fin, place}]}

    def set_race(self, on: bool) -> str:
        """Returns why it can't start, or ""."""
        if on and not season():
            return "De Pakjesrace is er alleen met kerst, van 19 tot en met 27 december."
        if on and not self.race_on:
            self._solo("race")
        self.race_on = bool(on)
        self.race = None
        self.race_next = 0.0
        return ""

    def race_prize(self, text: str) -> None:
        """What the winner gets, in the host's own words ("" for points only)."""
        self.cfg["race_prize"] = " ".join(str(text).split())[:60]

    def race_join(self, voter: str, name: str, join: bool) -> dict:
        if not self.race_on or not season():
            return {"ok": False, "msg": "De race staat nu uit."}
        r = self.race if self.race_phase() == "ready" else None
        if not join:
            self.race_in.discard(voter)
            if r:
                r["runners"] = [x for x in r["runners"] if x["voter"] != voter]
            return {"ok": True, "msg": "Je doet niet meer mee."}
        self.names[voter] = name = " ".join(name.split())[:24] or self.names.get(voter) or "Gast"
        self.race_in.add(voter)
        if r and not self._runner(voter):   # at the start line, and there is still room
            if len(r["runners"]) >= LANES:
                return {"ok": True, "msg": "De baan is vol. Je doet mee met de volgende race."}
            self._lane(voter)
        return {"ok": True, "msg": "Je doet mee. Straks zo snel mogelijk tikken!"}

    def _lane(self, voter):
        self.race["runners"].append({"voter": voter, "name": self.names.get(voter, "Gast"), "n": 0, "at": 0.0, "fin": 0.0, "place": 0})
        self.race_turns[voter] = self.race_turns.get(voter, 0) + 1

    def _runner(self, voter):
        return next((x for x in self.race["runners"] if x["voter"] == voter), None) if self.race else None

    def race_players(self, now=None) -> list:
        now = now or time.time()
        return [v for v in self.race_in if now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S]

    def race_start(self) -> str:
        now = time.time()
        if not self.race_on or not season(now):
            return "Zet de race eerst aan."
        if self.race_phase(now) in ("ready", "run"):
            return "De race is al bezig."
        here = sorted(self.race_players(now), key=lambda v: self.race_turns.get(v, 0))
        if not here:
            return "Er doet nog niemand mee. Gasten melden zich aan op hun telefoon."
        self.race = {"id": uuid.uuid4().hex[:8], "go": now + READY_S, "until": now + READY_S + RACE_S,
                     "done": 0.0, "runners": []}
        for v in here[:LANES]:
            self._lane(v)
        self._plan("race", now)
        return ""

    def race_phase(self, now=None) -> str:
        """ready (the start line), run, done (the result is on the screens), or ""."""
        r, now = self.race, now or time.time()
        if not (self.race_on and r):
            return ""
        if r["done"]:
            return "done" if now < r["done"] else ""
        return "ready" if now < r["go"] else "run"

    def race_tap(self, voter: str, race_id: str, n) -> dict:
        """The phone's total so far, not "one more": a message that gets lost costs nothing."""
        now = time.time()
        self.race_tick(now)
        x = self._runner(voter)
        if not x or self.race["id"] != race_id or self.race_phase(now) != "run" or type(n) is not int:
            return {"ok": False, "n": x["n"] if x else 0, "place": x["place"] if x else 0}
        r = self.race
        n = min(n, GOAL, int((now - r["go"]) * MAX_RATE) + 2)
        if n > x["n"]:
            was_at = x["at"] or r["go"]
            if n == GOAL:
                x["fin"] = now
                x["place"] = sum(1 for y in r["runners"] if y["fin"])
            x["n"], x["at"] = n, max(now, was_at)
            self.race_tick(now)
        return {"ok": True, "n": x["n"], "place": x["place"]}

    def race_tick(self, now=None):
        """Every second, and before anyone looks: the finish, and the end of Christmas."""
        now = now or time.time()
        if self.race_on and not season(now):
            self.set_race(False)
            return
        r = self.race
        if not (self.race_on and r) or r["done"] or now < r["go"]:
            return
        if now < r["until"] and not all(x["fin"] for x in r["runners"]):
            return
        r["done"] = now + SHOW_S
        # At the finish first; then who came furthest, and with as many taps who got there sooner.
        r["runners"].sort(key=lambda x: (x["place"] or 99, -x["n"], x["at"]))
        for i, x in enumerate(r["runners"]):
            x["place"] = i + 1 if x["n"] else 0
            if x["n"] and i < len(POINTS):
                self.add_points(x["voter"], x["name"], POINTS[i], "race")

    def race_screen(self, now=None) -> dict:
        """For the screens, no phone ids. {"id": ""} without a race."""
        now = now or time.time()
        self.race_tick(now)
        phase, r = self.race_phase(now), self.race
        if not phase:
            return {"id": ""}
        return {"id": r["id"], "phase": phase, "go": int(r["go"] * 1000),
                "until": int(r["until"] * 1000), "goal": GOAL, "points": POINTS, "prize": self.cfg.get("race_prize", ""),
                "runners": [[x["name"], x["n"], x["place"]] for x in r["runners"]]}

    def race_guest(self, voter: str, now: float) -> dict:
        self.race_tick(now)
        if not self.race_on:
            return {"race_on": False}
        phase, r, x = self.race_phase(now), self.race, self._runner(voter)
        return {"race_on": True, "race_in": voter in self.race_in, "race_prize": self.cfg.get("race_prize", ""),
                "race": {"id": r["id"], "phase": phase, "me": bool(x), "n": x["n"] if x else 0, "place": x["place"] if x else 0,
                         "of": len(r["runners"]), "goal": GOAL, "go_in": int((r["go"] - now) * 1000),
                         "end_in": int((r["until"] - now) * 1000),
                         "winner": r["runners"][0]["name"] if phase == "done" and r["runners"] and r["runners"][0]["n"] else ""} if phase else None}

    def race_admin(self) -> dict:
        now = time.time()
        self.race_tick(now)
        phase = self.race_phase(now)
        return {"race_season": season(now), "race_on": self.race_on, "race_prize": self.cfg.get("race_prize", ""), "race_players": len(self.race_players(now)),
                "race": {"phase": phase, "n": len(self.race["runners"]),
                         "top": [x["name"] for x in self.race["runners"][:3] if x["n"]] if phase == "done" else []} if phase else None}
