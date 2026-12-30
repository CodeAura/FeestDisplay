"""The bar and the kitchen: guests order on their phone, whoever pours or cooks sees it on /bar.

The host makes the menu in the dashboard and gives the page its own PIN. An order goes new -> busy -> ready -> away; one
with both drinks and food becomes two, because the bar and the kitchen each work through their own. When one is ready the
guest's phone says so, and the name stands in the island on the screens for a moment (not for a guest who is muted).
The bar can also ask for somebody to come: helpers see that on their phone and on /hulp, the host in the dashboard.
No prices and no payments. Mixed into sp_party.Party. In hub.json: bar_on, bar_pin, bar_menu, bar_screen, bar_orders.
"""
import secrets
import statistics
import time

import sp_hosts

STATIONS = {"drank": "bar", "eten": "keuken"}   # what is on the menu -> who makes it
MENU_MAX, ORDERS_MAX = 40, 150
OPEN_MAX, PIECES_MAX = 3, 8                     # orders a guest can have open at one station; pieces in one order
READY_KEEP_S, NO_KEEP_S, CALL_KEEP_S = 30 * 60, 5 * 60, 15 * 60
TOLD_S, TOLD_ADD_S = 60, 8                      # the island: how long it may still show; names that come this soon go together
EXAMPLE = [("Bier", "drank", True), ("Wijn", "drank", True), ("Cola", "drank", False), ("Water", "drank", False),
           ("Bitterballen", "eten", False), ("Chips", "eten", False)]


def _tidy(v, n) -> str:
    return " ".join("".join(c if c.isprintable() else " " for c in str(v or "").replace("<", "").replace(">", "")).split())[:n]


class Bar:
    def bar_init(self):
        self.cfg.setdefault("bar_on", False)
        menu = self.cfg.get("bar_menu")
        self.cfg["bar_menu"] = [{"id": str(m["id"]), "name": _tidy(m.get("name"), 32), "kind": m["kind"], "alc": m.get("alc") is True, "out": m.get("out") is True}
                                for m in menu if isinstance(m, dict) and m.get("id") and m.get("kind") in STATIONS][:MENU_MAX] if isinstance(menu, list) else []
        self.cfg.setdefault("bar_screen", True)      # the name in the island when an order is ready
        if not isinstance(self.cfg.get("bar_orders"), list):
            self.cfg["bar_orders"] = []              # in the settings file: a Hub that restarts loses nobody's drink
        self.bar_calls = []                          # {id, text, by_who: "bar"/"keuken", at, by: who comes, no: the host can't}
        self.bar_told = None                         # {id, names, station, at}: ready just now, for the screens
        self.bar_took = {"bar": [], "keuken": []}    # seconds of work per order, the latest ones
        self.bar_last = {"bar": 0.0, "keuken": 0.0}  # when the last one was ready

    def bar_reset(self):
        self.cfg["bar_orders"] = []
        self.bar_calls, self.bar_told = [], None

    # ---------- the menu, by the host ----------
    def bar_set(self, b) -> str:
        """{"on"}, {"screen"}, {"add": name, "kind", "alc"}, {"del": id}, {"out": id, "is": bool} or {"example": true}.
        Returns what is wrong, or ""."""
        menu = self.cfg["bar_menu"]
        if "on" in b:
            self.cfg["bar_on"] = b["on"] is True
        elif "screen" in b:
            self.cfg["bar_screen"] = b["screen"] is True
        elif "add" in b:
            return self._bar_add(b["add"], b.get("kind"), b.get("alc") is True)
        elif "del" in b:
            self.cfg["bar_menu"] = [m for m in menu if m["id"] != str(b["del"])]
        elif "out" in b:
            return self.bar_out(str(b["out"]), b.get("is") is True)
        elif b.get("example") is True:
            if menu:
                return "Er staat al iets op de kaart."
            for x in EXAMPLE:
                self._bar_add(*x)
        else:
            return "Ongeldige invoer."
        return ""

    def bar_admin(self) -> dict:
        self._bar_tidy()
        return {"on": bool(self.cfg["bar_on"]), "screen": bool(self.cfg["bar_screen"]), "pin": str(self.cfg.get("bar_pin") or ""), "menu": self.cfg["bar_menu"],
                "busy": self.bar_busy(), "ready": sum(o["state"] == "ready" for o in self.cfg["bar_orders"]), "calls": self.bar_wanted()}

    def _bar_add(self, name, kind, alc) -> str:
        name = _tidy(name, 32)
        if not name:
            return "Vul eerst een naam in."
        if kind not in STATIONS:
            return "Kies een drankje of een hapje."
        if any(m["name"].casefold() == name.casefold() for m in self.cfg["bar_menu"]):
            return f"{name} staat al op de kaart."
        if len(self.cfg["bar_menu"]) >= MENU_MAX:
            return f"Er passen hooguit {MENU_MAX} dingen op de kaart."
        self.cfg["bar_menu"] = [*self.cfg["bar_menu"], {"id": secrets.token_hex(4), "name": name, "kind": kind, "alc": bool(alc) and kind == "drank", "out": False}]
        return ""

    def bar_out(self, mid, out) -> str:
        m = next((m for m in self.cfg["bar_menu"] if m["id"] == mid), None)
        if not m:
            return "Dat staat niet meer op de kaart."
        m["out"] = bool(out)
        return ""

    # ---------- a guest ----------
    def bar_order(self, voter, name, items, note) -> dict:
        """items: [[id, how many], ...]."""
        self._bar_tidy()
        if not self.cfg["bar_on"]:
            return {"ok": False, "msg": "Bestellen staat nu uit."}
        menu, want = {m["id"]: m for m in self.cfg["bar_menu"]}, {}
        for it in items if isinstance(items, list) else []:
            if not (isinstance(it, list) and len(it) == 2 and isinstance(it[1], int) and not isinstance(it[1], bool) and it[1] > 0):
                return {"ok": False, "msg": "Kies eerst iets van de kaart."}
            want[str(it[0])] = want.get(str(it[0]), 0) + it[1]
        if not want:
            return {"ok": False, "msg": "Kies eerst iets van de kaart."}
        if any(i not in menu for i in want):
            return {"ok": False, "msg": "De kaart is net veranderd. Kies opnieuw."}
        gone = [menu[i]["name"] for i in want if menu[i]["out"]]
        if gone:
            return {"ok": False, "msg": f"{gone[0]} is net op. Kies iets anders."}
        if sum(want.values()) > PIECES_MAX:
            return {"ok": False, "msg": f"Bestel hooguit {PIECES_MAX} dingen tegelijk."}
        orders, per = self.cfg["bar_orders"], {}
        for i, n in want.items():
            per.setdefault(STATIONS[menu[i]["kind"]], []).append({"id": i, "name": menu[i]["name"], "alc": menu[i]["alc"], "n": n})
        for st in per:
            if sum(o["voter"] == voter and o["station"] == st and o["state"] in ("new", "busy") for o in orders) >= OPEN_MAX:
                return {"ok": False, "msg": f"Je hebt al {OPEN_MAX} bestellingen open bij de {st}. Wacht tot er een klaar is."}
        if len(orders) + len(per) > ORDERS_MAX:
            return {"ok": False, "msg": "Het is nu te druk. Probeer het straks nog eens."}
        name = _tidy(name, 24) or self.names.get(voter) or "Gast"
        self.names[voter] = name
        for st, what in per.items():
            orders.append({"id": secrets.token_hex(4), "voter": voter, "name": name, "station": st, "items": what,
                           "note": _tidy(note, 80), "state": "new", "at": time.time(), "why": ""})
        return {"ok": True, "msg": "Besteld. Je telefoon zegt het als het klaar is."}

    def bar_cancel(self, voter, oid) -> dict:
        o = next((o for o in self.cfg["bar_orders"] if o["id"] == oid and o["voter"] == voter), None)
        if not o or o["state"] != "new":
            return {"ok": False, "msg": "Ze zijn er al mee bezig."}
        self.cfg["bar_orders"].remove(o)
        return {"ok": True, "msg": "Je bestelling is geannuleerd."}

    def bar_guest(self, voter) -> dict:
        self._bar_tidy()
        mine = []
        for o in self.cfg["bar_orders"]:
            if o["voter"] == voter:
                ahead = self._bar_ahead(o)
                mine.append({**{k: o[k] for k in ("id", "station", "items", "state", "why")}, "ahead": ahead,
                             "mins": self._bar_mins(o["station"], ahead) if o["state"] in ("new", "busy") else None})
        return {"menu": [{k: m[k] for k in ("id", "name", "kind", "alc", "out")} for m in self.cfg["bar_menu"]], "mine": mine,
                "busy": self.bar_busy(), "max": PIECES_MAX}

    # ---------- how busy it is ----------
    def _bar_open(self, st) -> list:
        return [o for o in self.cfg["bar_orders"] if o["station"] == st and o["state"] in ("new", "busy")]

    def _bar_ahead(self, o) -> int:
        """How many orders at the same station came first and aren't ready."""
        return sum(x["at"] < o["at"] for x in self._bar_open(o["station"]) if x is not o)

    def _bar_mins(self, st, ahead):
        """About how many minutes one more order takes, with so many before it; None until there is something to go by."""
        took = self.bar_took[st]
        if len(took) < 3:
            return None
        m = (ahead + 1) * statistics.median(took) / 60
        return max(1, round(m)) if m <= 10 else min(60, 5 * round(m / 5))

    def bar_busy(self) -> list:
        """Per station with something on the menu: {station, level: 0 calm, 1 busy, 2 very busy, open, mins}."""
        out = []
        for kind, st in STATIONS.items():
            if any(m["kind"] == kind for m in self.cfg["bar_menu"]):
                n = len(self._bar_open(st))
                mins = self._bar_mins(st, n)
                out.append({"station": st, "open": n, "mins": mins, "level": (n > 2) + (n > 6) if mins is None else (mins > 5) + (mins > 12)})
        return out

    # ---------- the bar and the kitchen ----------
    def bar_move(self, oid, state) -> str:
        """An order goes on (or back): "busy", "ready", "done" (picked up) or "no" (can't be made)."""
        self._bar_tidy()
        o = next((o for o in self.cfg["bar_orders"] if o["id"] == oid and o["state"] != "no"), None)
        if not o:
            return "Die bestelling is er niet meer."
        if state not in ("busy", "ready", "done", "no"):
            return "Ongeldige invoer."
        now, was, st = time.time(), o["state"], o["station"]
        if state == was:
            return ""
        if state == "done":
            if was != "ready":
                return "Deze bestelling is nog niet klaar."
            self.cfg["bar_orders"].remove(o)
        else:
            o["state"], o["since"] = state, now
        if state == "ready":
            # What this one took: from when it came in, or from when the one before it was done.
            self.bar_took[st] = [*self.bar_took[st], min(1800, now - max(o["at"], self.bar_last[st]))][-8:]
            self.bar_last[st] = now
            if self.cfg.get("bar_screen") and not self.muted(o["voter"]):
                t = self.bar_told
                if t and t["station"] == st and now - t["at"] < TOLD_ADD_S:
                    self.bar_told = {**t, "names": [*t["names"], o["name"]] if o["name"] not in t["names"] else t["names"], "of": [*t["of"], oid]}
                else:
                    self.bar_told = {"id": oid, "names": [o["name"]], "of": [oid], "station": st, "at": now}
        elif was == "ready" and self.bar_told and self.bar_told["of"] == [oid]:
            self.bar_told = None   # already picked up, or not ready after all
        if state == "no":
            out = {m["id"] for m in self.cfg["bar_menu"] if m["out"]}
            gone = [i["name"] for i in o["items"] if i["id"] in out]
            o["why"] = f"{gone[0]} is op." if gone else f"Dit lukt nu niet. Vraag het even aan de {st}."
        return ""

    def _bar_tidy(self):
        now = time.time()
        keep = [o for o in self.cfg["bar_orders"] if not (o["state"] == "ready" and now - o.get("since", now) > READY_KEEP_S
                                                          or o["state"] == "no" and now - o.get("since", now) > NO_KEEP_S)]
        if len(keep) != len(self.cfg["bar_orders"]):
            self.cfg["bar_orders"] = keep
        self.bar_calls = [c for c in self.bar_calls if now - c["at"] < CALL_KEEP_S]

    def bar_state(self) -> dict:
        self._bar_tidy()
        now, stars = time.time(), sp_hosts.stars(self.cfg)
        out = {m["id"] for m in self.cfg["bar_menu"] if m["out"]}
        return {"on": self.cfg["bar_on"], "orders": [{**{k: o[k] for k in ("id", "name", "station", "note", "state")}, "ago": int(now - o["at"]), "star": stars.get(o["voter"], 0),
                                                      "items": [{**i, "out": i["id"] in out} for i in o["items"]]} for o in self.cfg["bar_orders"] if o["state"] != "no"],
                "menu": self.cfg["bar_menu"], "busy": self.bar_busy(),
                "calls": [{"id": c["id"], "text": c["text"], "station": c["station"], "by": c["by"], "no": c["no"], "ago": int(now - c["at"])} for c in self.bar_calls]}

    def bar_screen(self, now):
        t = self.bar_told
        return {"id": t["id"] + str(len(t["names"])), "names": t["names"], "station": t["station"]} if t and now - t["at"] < TOLD_S and self.cfg["bar_on"] else None

    # ---------- somebody has to come ----------
    def bar_call(self, text, station) -> str:
        text = _tidy(text, 120)
        if not text:
            return "Typ eerst wat je nodig hebt."
        self._bar_tidy()
        if any(c["text"].casefold() == text.casefold() and not c["no"] for c in self.bar_calls):
            return "Dat heb je net al gevraagd."
        if len(self.bar_calls) >= 6:
            return "Er staan al 6 oproepen open. Haal er eerst een weg."
        self.bar_calls = [*self.bar_calls, {"id": secrets.token_hex(4), "text": text, "station": "keuken" if station == "keuken" else "bar", "at": time.time(), "by": [], "no": False}]
        return ""

    def bar_call_done(self, cid) -> str:
        self.bar_calls = [c for c in self.bar_calls if c["id"] != cid]
        return ""

    def bar_wanted(self) -> list:
        """The calls nobody took yet."""
        self._bar_tidy()
        return [{"id": c["id"], "text": c["text"], "who": c["station"], "ago": int(time.time() - c["at"])} for c in self.bar_calls if not c["by"] and not c["no"]] if self.cfg["bar_on"] else []

    def bar_coming(self, cid, name, ok=True) -> bool:
        c = next((c for c in self.bar_calls if c["id"] == cid and not c["by"] and not c["no"]), None)
        if not c:
            return False
        if ok:
            c["by"].append(name)
        else:
            c["no"] = True
        return True

    def bar_coming_guest(self, voter, cid) -> bool:
        name = self._helpers().get(voter)
        return bool(name) and self.bar_coming(cid, name)
