"""Vuurpijl op scherp: a game for New Year only. A rocket climbs on the screens and the points go up with it. Tap Stop on
your phone to take them; wait too long and it goes off, and you have nothing.

It exists from 28 December to 2 January by the Hub's own date. Outside those days it can't be started, no page shows it,
and one that is still on stops by itself (pijl_tick)."""
import datetime
import random
import time
import uuid

READY_S = 10         # sign up until the launch
MIN_S, MAX_S = 2.5, 20   # it goes off somewhere in between; nobody knows when, and at MAX_S the points are 100
LEAD_S = 0.8         # the screens hear the moment this long before, so they all go off together
GRACE_S = 0.15       # a tap on its way when it went off
BANG_S = 2.4         # the bang on the screens, before the result
SHOW_S = 12


def season(now=None) -> bool:
    """28 December to 2 January, the days of the New Year decoration. On every other day the game doesn't exist."""
    d = datetime.date.fromtimestamp(time.time() if now is None else now)
    return (d.month == 12 and d.day >= 28) or (d.month == 1 and d.day <= 2)


def points(t: float) -> int:
    """What t seconds in the air are worth: slow at first, then faster. The same sum in web/hub.js and hub/guest.html."""
    return max(1, min(100, int(100 * (max(0, t) / MAX_S) ** 1.5)))


class Pijl:
    """Part of sp_party.Party."""

    def pijl_init(self):
        self.pijl_on = False
        self.pijl_in = set()     # voters who signed up
        self.pijl = None         # {id, go, boom, settled, players {voter: [name, points or 0]}}

    def set_pijl(self, on: bool) -> str:
        """Returns why it can't start, or ""."""
        if on and not season():
            return "Vuurpijl op scherp is er alleen met oud en nieuw, van 28 december tot en met 2 januari."
        if on and not self.pijl_on:
            self._solo("pijl")
        self.pijl_on = bool(on)
        self.pijl = None
        self.pijl_next = 0.0
        return ""

    def pijl_phase(self, now=None) -> str:
        """ready, fly (until the bang is over), done (the result is on the screens), or ""."""
        p, now = self.pijl, now or time.time()
        if not (self.pijl_on and p):
            return ""
        if now < p["go"]:
            return "ready"
        end = p["boom"] + BANG_S
        return "fly" if now < end else "done" if now < end + SHOW_S else ""

    def pijl_join(self, voter: str, name: str, join: bool) -> dict:
        if not self.pijl_on or not season():
            return {"ok": False, "msg": "Vuurpijl op scherp staat nu uit."}
        ready = self.pijl_phase() == "ready"
        if not join:
            self.pijl_in.discard(voter)
            if ready:
                self.pijl["players"].pop(voter, None)
            return {"ok": True, "msg": "Je doet niet meer mee."}
        self.names[voter] = name = " ".join(name.split())[:24] or self.names.get(voter) or "Gast"
        self.pijl_in.add(voter)
        if ready:
            self.pijl["players"].setdefault(voter, [name, 0])
        return {"ok": True, "msg": "Je doet mee. Druk op tijd op Stop!"}

    def pijl_here(self, now=None) -> list:
        now = now or time.time()
        return [v for v in self.pijl_in if now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S]

    def pijl_start(self) -> str:
        now = time.time()
        if not self.pijl_on or not season(now):
            return "Zet Vuurpijl op scherp eerst aan."
        if self.pijl_phase(now) in ("ready", "fly"):
            return "De vuurpijl is al onderweg."
        here = self.pijl_here(now)
        if not here:
            return "Er doet nog niemand mee. Gasten melden zich aan op hun telefoon."
        go = now + READY_S
        self.pijl = {"id": uuid.uuid4().hex[:8], "go": go, "boom": go + random.uniform(MIN_S, MAX_S), "settled": False,
                     "players": {v: [self.names.get(v, "Gast"), 0] for v in here}}
        self._plan("pijl", now)
        return ""

    def pijl_stop(self, voter: str, pijl_id: str) -> dict:
        now = time.time()
        self.pijl_tick(now)
        p = self.pijl
        x = p["players"].get(voter) if self.pijl_on and p and p["id"] == pijl_id else None
        if not x or now < p["go"]:
            return {"ok": False, "pts": 0}
        if not x[1] and now <= p["boom"] + GRACE_S:
            x[1] = points(min(now, p["boom"]) - p["go"])
            if all(y[1] for y in p["players"].values()):   # nobody left to wait for
                p["boom"] = min(p["boom"], now + LEAD_S + 0.7)
        return {"ok": bool(x[1]), "pts": x[1]}

    def pijl_tick(self, now=None):
        """Every second, and before anyone looks: the points once it went off, and the end of the season."""
        now = now or time.time()
        if self.pijl_on and not season(now):
            self.set_pijl(False)
            return
        p = self.pijl
        if self.pijl_on and p and not p["settled"] and now > p["boom"] + GRACE_S:
            p["settled"] = True
            for v, (name, pts) in p["players"].items():
                if pts:
                    self.add_points(v, name, pts, "pijl")

    def pijl_screen(self, now=None) -> dict:
        """For the screens and phones, no phone ids. When it goes off is in here only just before (LEAD_S)."""
        now = now or time.time()
        self.pijl_tick(now)
        phase, p = self.pijl_phase(now), self.pijl
        if not phase:
            return {"id": ""}
        won = sorted((x for x in p["players"].values() if x[1]), key=lambda x: -x[1])
        out = {"id": p["id"], "phase": phase, "now": int(now * 1000), "go": int(p["go"] * 1000), "n": len(p["players"]), "won": won,
               "boom": int(p["boom"] * 1000) if now >= p["boom"] - LEAD_S else 0}
        if phase == "done":
            out.update(at=points(p["boom"] - p["go"]), lost=[x[0] for x in p["players"].values() if not x[1]])
        return out

    def pijl_guest(self, voter: str, now: float) -> dict:
        self.pijl_tick(now)
        if not self.pijl_on:
            return {"pijl_on": False}
        phase, p = self.pijl_phase(now), self.pijl
        x = p["players"].get(voter) if phase else None
        return {"pijl_on": True, "pijl_in": voter in self.pijl_in,
                "pijl": {"id": p["id"], "phase": phase, "me": bool(x), "pts": x[1] if x else 0, "go_in": int((p["go"] - now) * 1000)} if phase else None}

    def pijl_admin(self) -> dict:
        now = time.time()
        self.pijl_tick(now)
        phase, p = self.pijl_phase(now), self.pijl
        best = max(p["players"].values(), key=lambda x: x[1], default=None) if phase == "done" else None
        return {"pijl_season": season(now), "pijl_on": self.pijl_on, "pijl_players": len(self.pijl_here(now)),
                "pijl": {"phase": phase, "n": len(p["players"]), "best": best if best and best[1] else None} if phase else None}
