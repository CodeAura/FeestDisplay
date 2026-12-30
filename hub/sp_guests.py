"""The guest list: who joined, and what the host decides about one guest.

* mute: nothing this guest sends reaches the screens anymore: messages, photos, requests, emoji's, fireworks, drawings and
  rules. What still waited goes away. They can keep playing along with the games.
* name: the host gave them another name; what the phone says no longer counts.
* claims: the names of the host and the helpers are kept free. Who types one, plays as "Gast" until the host says in the
  dashboard that this phone is that person; a two-digit code on both screens shows which phone it is.

It belongs to the phone (voter), not to the name. That id never leaves the Hub: the dashboard gets sp_hosts.key().
* names: what surely is no name is refused (sp_names.py), and so is the name of another guest who is here. Without a good
  name a guest is "Gast"; the page asks for another one. The host can switch this off.

Kept in hub.json under "guests": {voter: {"name", "mute", "until", "own"}}, only for guests with something set.
Mixed into sp_party.Party, like sp_pilot.
"""
import time

import sp_hosts
import sp_names

MAX_LIST = 200
TAKEN_S = 1800           # a name is taken while the other guest was here this long ago at most
CLAIM_NO_S = 600         # the host said no: this long the same phone can't ask for that name again
MUTE_MAX = 720   # for how many minutes at most the host can mute somebody; 0: until they are turned on again
# What a muted guest can't do. Guessing, voting and answering go on: those don't put their words or pictures on a screen.
QUIET = ("message", "request", "wish", "emoji", "log", "rocket", "ink")


class Guests:
    def guests_init(self):
        self.sent = {}        # voter -> [messages, photos, requests] this party
        self.claims = {}      # voter -> the id of the host or helper they say they are
        self.name_no = {}     # voter -> why the name this phone sends can't be used
        self.claim_no = {}    # (voter, id) -> when the host said no

    def _guest_cfg(self) -> dict:
        g = self.cfg.get("guests")
        return g if isinstance(g, dict) else {}

    def _guest_is(self, voter, what) -> bool:
        g = self._guest_cfg().get(voter)
        return bool(isinstance(g, dict) and g.get(what))

    def muted(self, voter) -> bool:
        return self._guest_is(voter, "mute") and self.mute_left(voter) != 0

    def mute_left(self, voter):
        """The seconds a guest stays muted; 0 when that is over, None without an end."""
        g = self._guest_cfg().get(voter)
        until = g.get("until") if isinstance(g, dict) else None
        return max(0, int(until - time.time())) if isinstance(until, (int, float)) and until > 0 else None

    def _mutes_over(self):
        """Whoever's time is up is a guest like the others again."""
        saved = self._guest_cfg()
        if any(isinstance(g, dict) and g.get("mute") and self.mute_left(v) == 0 for v, g in saved.items()):
            rest = {v: {k: x for k, x in g.items() if k not in ("mute", "until")} if isinstance(g, dict) and g.get("mute") and self.mute_left(v) == 0 else g for v, g in saved.items()}
            self.cfg["guests"] = {v: g for v, g in rest.items() if g is saved[v] or g.get("own")}

    def quiet(self, voter, action, body) -> bool:
        """Is this something a muted guest can't do?"""
        return self.muted(voter) and (action in QUIET or action == "rad" and "rule" in body
                                      or action == "tek" and (body.get("join") is True or "pick" in body))

    def own_name(self, voter) -> str:
        """The name the host gave this guest, or ""."""
        g = self._guest_cfg().get(voter)
        return str(g.get("own") or "") if isinstance(g, dict) else ""

    def count_sent(self, voter, i):
        self.sent.setdefault(voter, [0, 0, 0])[i] += 1

    # ---------- the names of the host and the helpers ----------
    def free_name(self, voter, name) -> str:
        """The name this phone may use: "Gast" while it says it is the host or a helper and the host hasn't confirmed that."""
        c = sp_hosts.owner(self.cfg, name)
        self.name_no.pop(voter, None)
        if not c:
            self.claims.pop(voter, None)
            name = sp_names.tidy(name)
            why = self.name_why(voter, name)
            if why:
                self.name_no[voter] = why
            return "Gast" if why else name
        if c["voter"] == voter:
            self.claims.pop(voter, None)
            return c["name"]
        self.claims[voter] = c["id"]
        return "Gast"

    def name_why(self, voter, name) -> str:
        """Why this guest can't have this name, or ""."""
        if not self.cfg.get("names_check", True):
            return ""
        why, now, f = sp_names.problem(name), time.time(), sp_names.flat(name)
        if not why and any(v != voter and sp_names.flat(n) == f and now - self.guests_seen.get(v, 0) < TAKEN_S for v, n in self.names.items()):
            why = f"Er is al een {name}. Zet er een letter achter, zoals {name[:20]} B."
        return why

    def new_name(self, voter, name) -> dict:
        """The guest fills in a name: can it be used?"""
        got = self.free_name(voter, name)
        why = self.name_no.pop(voter, "")
        if why:
            return {"ok": False, "msg": why}
        self._rename(voter, got)
        return {"ok": True, "name": got if got != "Gast" else sp_names.tidy(name)}

    def check_guest(self, voter):
        """A phone asks for its page. The host may have added its name as a helper just now."""
        name = self.names.get(voter)
        if name and name != "Gast" and (sp_hosts.owner(self.cfg, name) or {"voter": voter})["voter"] != voter:
            self._rename(voter, self.free_name(voter, name))

    def _claim_said_no(self, voter, cid) -> bool:
        return time.time() - self.claim_no.get((voter, cid), 0) < CLAIM_NO_S

    def open_claims(self) -> dict:
        """What the host still has to say yes or no to: {voter: id}, only phones with the page open now."""
        now, ids = time.time(), {c["id"] for c in sp_hosts._all(self.cfg)}
        return {v: c for v, c in self.claims.items() if c in ids and not self.muted(v) and not self._claim_said_no(v, c)
                and now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S}

    def claim_view(self, voter):
        """For that phone itself."""
        c = next((c for c in sp_hosts._all(self.cfg) if c["id"] == self.claims.get(voter)), None)
        return {"name": c["name"], "code": sp_hosts.code(voter), "no": self._claim_said_no(voter, c["id"]) or self.muted(voter)} if c else None

    def claims_admin(self) -> list:
        names = {c["id"]: c for c in sp_hosts._all(self.cfg)}
        return [{"key": sp_hosts.key(v), "code": sp_hosts.code(v), "name": names[c]["name"], "what": c if c == "host" else next((r for r in sp_hosts.EXTRA if names[c].get(r)), "hulp")} for v, c in self.open_claims().items()]

    def claim_answer(self, key, ok) -> str:
        """The host answers. Returns what is wrong, or ""."""
        voter, cid = next(((v, c) for v, c in self.claims.items() if sp_hosts.key(v) == key), ("", ""))
        if not voter:
            return "Die gast is er niet meer."
        if not ok:
            self.claim_no[(voter, cid)] = time.time()
            return ""
        name = sp_hosts.give(self.cfg, voter, cid)
        if not name:
            return "Die naam staat er niet meer bij."
        self.claims.pop(voter)
        self._rename(voter, name)
        return ""

    # ---------- the helpers' page (/hulp) ----------
    def help_state(self, reqs=True) -> dict:
        """What the page for helpers shows: what waits, and the guests with whether they are muted. reqs False: the DJ picks the songs."""
        return {"msgs": [{"id": m["id"], "name": m["name"], "text": m["text"], "photo": m.get("photo", "")} for m in self.msgs],
                "reqs": [{"id": r["id"], "name": r["name"], "title": r["title"], "artist": r["artist"], "art": r["art"]}
                         for r in self.reqs if r["state"] == "wait"] if reqs else [],
                "calls": self.bar_wanted(),
                "guests": [{k: g[k] for k in ("key", "name", "here", "ago", "star", "mute", "left", "pts", "msgs", "photos", "reqs")} for g in self.guest_list()]}

    def help_mute(self, key, on, mins=0) -> str:
        """A helper mutes a guest, or turns them back on; not the host or another helper. Returns what is wrong, or ""."""
        if any(sp_hosts.helps(g["star"]) for g in self.guest_list() if g["key"] == key):
            return "Dit is de host of iemand die meehelpt."
        return self.guest_set({"key": key, "mute": on, "mins": mins})

    # ---------- the dashboard ----------
    def guest_list(self) -> list:
        self._mutes_over()
        now, stars, saved = time.time(), sp_hosts.stars(self.cfg), self._guest_cfg()
        rows = []
        for v in {**self.names, **saved}:
            g = saved.get(v) if isinstance(saved.get(v), dict) else {}
            seen, n = self.guests_seen.get(v, 0), self.sent.get(v, [0, 0, 0])
            rows.append({"key": sp_hosts.key(v), "name": self.names.get(v) or str(g.get("own") or g.get("name") or "Gast"),
                         "here": now - seen < self.GUEST_ACTIVE_S, "ago": int(now - seen) if seen else -1,
                         "pts": self.scores.get(v, {}).get("pts", 0), "msgs": n[0], "photos": n[1], "reqs": n[2],
                         "star": stars.get(v, 0), "mute": self.muted(v), "left": self.mute_left(v) if g.get("mute") else None, "own": bool(g.get("own"))})
        rows.sort(key=lambda r: (not r["here"], not (r["star"] or r["mute"]), -r["pts"], r["name"].casefold()))
        return rows[:MAX_LIST]

    def _guest_roles(self, voter, roles) -> str:
        mine = next((c for c in sp_hosts._all(self.cfg) if c["voter"] == voter), None)
        name = mine["name"] if mine else self.names.get(voter, "")
        if not name or name == "Gast":
            return "Geef deze gast eerst een naam."
        c = sp_hosts.owner(self.cfg, name)
        if c and c["voter"] not in ("", voter):
            return f"{c['name']} is al gekoppeld aan een andere telefoon."
        why = sp_hosts.set_roles(self.cfg, name, roles)
        c = None if why else sp_hosts.owner(self.cfg, name)
        if c:
            sp_hosts.give(self.cfg, voter, c["id"])
        return why

    def guest_set(self, b) -> str:
        """{"key": a guest, and "mute": true/false (with "mins": for so long, 0 or none: without an end), "name": another name ("" gives them their own back), or
        "roles": what they are at this party (sp_hosts.set_roles); that also links this phone}.
        Returns what is wrong, or ""."""
        self._mutes_over()
        saved = dict(self._guest_cfg())
        voter = next((v for v in {**self.names, **saved} if sp_hosts.key(v) == str(b.get("key") or "")), "")
        if not voter:
            return "Die gast is er niet meer."
        star = sp_hosts.stars(self.cfg).get(voter, 0)
        g = dict(saved.get(voter) if isinstance(saved.get(voter), dict) else {})
        if "roles" in b:
            return self._guest_roles(voter, b["roles"])
        if "mute" in b:
            if b["mute"] and star & 3 == 2:
                return "Dit is je eigen telefoon."
            mins = b.get("mins") or 0
            if isinstance(mins, bool) or not isinstance(mins, int) or not 0 <= mins <= MUTE_MAX:
                return f"Kies 1 tot {MUTE_MAX} minuten."
            g["mute"] = bool(b["mute"])
            g.pop("until", None)
            if b["mute"] and mins:
                g["until"] = int(time.time() + mins * 60)
        if "name" in b:
            g["own"] = " ".join("".join(c for c in str(b["name"] or "") if c.isprintable()).split())[:24]
        c = sp_hosts.owner(self.cfg, g["own"]) if "name" in b and g.get("own") else None
        if c and c["voter"] != voter:
            return f"De naam {c['name']} is van wie het feest geeft of meehelpt. Kies een andere naam."
        g["name"] = g.get("own") or self.names.get(voter) or g.get("name") or "Gast"
        if any(g.get(k) for k in ("mute", "own")):
            saved[voter] = g
        else:
            saved.pop(voter, None)
        self.cfg["guests"] = saved
        if g.get("own") and "name" in b:
            if star:
                sp_hosts.rename(self.cfg, voter, g["own"])
            self._rename(voter, g["own"])
        if b.get("mute"):
            self._silence(voter)
        return ""

    def _rename(self, voter, name):
        """Everywhere this name still stands."""
        self.names[voter] = name
        if voter in self.scores:
            self.scores[voter]["name"] = name
        for x in [*self.msgs, *self.shown, *self.reqs, *([self.msg_now] if self.msg_now else [])]:
            if x.get("voter") == voter:
                x["name"] = name

    def _silence(self, voter):
        self.msgs = [m for m in self.msgs if m["voter"] != voter]
        self.shown = [m for m in self.shown if m.get("voter") != voter]
        if self.msg_now and self.msg_now.get("voter") == voter:
            self.msg_now = None
        for r in self.reqs:
            if r["voter"] == voter and r["state"] == "wait":
                r["state"] = "no"
        self.tek_in.discard(voter)
        t = self.tek
        if t and t["voter"] == voter:
            if t["word"]:
                t["ink"].append(["c"])   # drawing right now: a clean sheet, and the turn is over
                self.tek_stop()
            else:
                self.tek = None
