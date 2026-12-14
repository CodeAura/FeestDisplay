"""FeestDisplay Hub: the party lights, through Home Assistant.

The host gives the Hub the address of Home Assistant and a long-lived token, and picks lights. "Aan" first snapshots
those lights in a scene (scene.create), so "Uit" puts every light back exactly as it was (scene.turn_on). While the
lights are on they follow the colour of the album cover (the screens report it), dim while the music is paused or
during a break, and flash on a bingo, the winner of the evening and midnight on New Year's Eve. A notice on the
screens makes them blink twice; an important one (Belangrijk) for 8 seconds.

Events: with the same address and token the Hub tells Home Assistant what happens at the party (the event
"feestdisplay", with a "type" such as party_break_begint, bingo or winnaar), so the host can make their own
automations: a disco ball on for the winner, the blinds down when the Party Break starts. That works without lights.

Every call to Home Assistant runs in the background or outside the Hub's lock: a slow Home Assistant never slows the
screens. The token stays in hub.json and never goes back to the dashboard.
"""
import colorsys
import json
import re
import threading
import time
import urllib.error
import urllib.request

EVENT = "feestdisplay"      # the event type in Home Assistant; what happened is in its data: {"type": ...}
OLD_EVENT = "spotiparty"    # the same event under the app's old name: automations from before 5.0 keep working
SCENE = "feestdisplay_voor" # the lights as they were before the party: "Uit" puts them back
DIM = 0.25                  # paused or a break: a quarter of the brightness
MIN_GAP_S = 4               # at most one colour change every 4 seconds (Zigbee lights don't like more)
COLOR_MODES = {"hs", "xy", "rgb", "rgbw", "rgbww"}   # lights that can take the cover's colour (not only white)
LAMP_L = 0.42               # the lamp's lightness: the screens' accent (58%) a bit darker, same hue and saturation
WHITE = [255, 222, 190]     # a black or grey cover: soft warm white ...
WHITE_DIM = 0.6             # ... at 60% of the chosen brightness
COOL_K = 6500               # a white cover: cool white (the white LED on RGBW lights, 6500 K on Hue-like lights)
BLINK_S = 0.7               # half a blink: off this long, then on this long (slower lights still keep up)
ALERT_S = 8                 # an important notice blinks this long
SLOW_S = 5                  # "Trage lampen" (LED strips that lag): 5 s per blink step, and 5 s rest after a flash


def grey(color):
    """No colour of its own: the screens report ffffff for a white cover, 808080 for a black or grey one."""
    return colorsys.rgb_to_hls(*(int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)))[2] < 0.1


def is_group(attrs):
    """A group of lights, not a lamp: a Home Assistant light group lists its members in entity_id; Hue rooms and
    zones say is_hue_group, deCONZ groups is_deconz_group."""
    return isinstance(attrs.get("entity_id"), list) or any(
        k.startswith("is_") and k.endswith("_group") and v is True for k, v in attrs.items())


def lamp_rgb(color):
    """The cover's colour (rrggbb, light enough for text on the screens) as the lamp's: darker, same hue and saturation,
    so the light is a deep version of the cover's colour instead of a pale one."""
    h, _, s = colorsys.rgb_to_hls(*(int(color[i:i + 2], 16) / 255 for i in (0, 2, 4)))
    return [round(v * 255) for v in colorsys.hls_to_rgb(h, LAMP_L, s)]


class LightsError(Exception):
    pass


class Lights:
    def __init__(self, cfg, save):
        self.save = save
        self.c = cfg.setdefault("lights", {})
        for k, v in (("url", ""), ("token", ""), ("ids", []), ("found", []), ("bright", 80), ("on", False), ("slow", False),
                     ("events", True)):
            self.c.setdefault(k, v)
        self.color = ""          # rrggbb: the cover's colour, as the screens report it
        self.sent = None         # (colour, brightness) last sent to Home Assistant
        self.sent_at = 0.0
        self.flashed = ""        # the moment last flashed: each moment once
        self.err = ""
        self.busy = False
        self.quiet_until = 0.0   # after a flash: no colour until then (slow lights are still flashing)
        self.ev_last = ""        # the last event sent, for the dashboard: "bingo om 21:30"
        self.ev_err = ""

    def admin(self):
        c = self.c
        return {"url": c["url"], "token": bool(c["token"]), "ids": c["ids"], "found": c["found"],
                "bright": c["bright"], "on": c["on"], "slow": c["slow"], "color": self.color, "error": self.err,
                "events": c["events"], "ev_last": self.ev_last, "ev_err": self.ev_err}

    def configure(self, b):
        """The dashboard's fields. An empty token keeps the one saved: the dashboard never sees it."""
        c = self.c
        if "url" in b:
            url = str(b["url"]).strip().rstrip("/")
            if url and not re.fullmatch(r"https?://[A-Za-z0-9.\-\[\]:]+(:\d{1,5})?", url):
                raise LightsError("Vul het adres in zoals in je browser, bijvoorbeeld http://homeassistant.local:8123")
            c["url"] = url
        if str(b.get("token", "")).strip():
            c["token"] = str(b["token"]).strip()
        if "ids" in b:
            c["ids"] = [str(x) for x in b["ids"] if str(x).startswith("light.")][:30]
        if "bright" in b:
            c["bright"] = max(5, min(100, int(b["bright"])))
        if "slow" in b:
            c["slow"] = bool(b["slow"])
        if "events" in b:
            c["events"] = bool(b["events"])
        self.sent = None   # a new brightness or other lights: send again
        self.save()

    def _call(self, method, path, body=None):
        c = self.c
        if not c["url"] or not c["token"]:
            raise LightsError("Vul eerst het adres van Home Assistant en een token in.")
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(c["url"] + path, data=data, method=method,
                                     headers={"Authorization": "Bearer " + c["token"],
                                              "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=8) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 401:
                raise LightsError("Home Assistant weigert de token. Maak een nieuwe aan in je profiel, onder Beveiliging.")
            raise LightsError(f"Home Assistant gaf fout {e.code}.")
        except (OSError, ValueError):
            raise LightsError("Home Assistant is niet bereikbaar op dat adres.")

    def fire(self, kind, data=None, test=False):
        """Tell Home Assistant what happened (in the background: never slows the Hub). Only with an address and a
        token, and the events switched on (a test always goes)."""
        c = self.c
        if not c["url"] or not c["token"] or not (c["events"] or test):
            return
        body = {"type": kind, **(data or {})}

        def run():
            try:
                self._call("POST", f"/api/events/{EVENT}", body)
                self._call("POST", f"/api/events/{OLD_EVENT}", body)
                self.ev_last, self.ev_err = f"{kind} om {time.strftime('%H:%M')}", ""
            except LightsError as e:
                self.ev_err = str(e)
        threading.Thread(target=run, daemon=True, name="hub-ha-event").start()

    def fetch(self):
        """Every colour light (RGB/RGBW) in Home Assistant: [{id, name}], by name. White-only lights can't follow
        the cover and groups (rooms, zones) would double the lamps in them, so neither is offered, and ones picked
        before drop out."""
        states = self._call("GET", "/api/states")
        found = sorted(({"id": s["entity_id"], "name": s["attributes"].get("friendly_name") or s["entity_id"],
                         "modes": sorted(s["attributes"].get("supported_color_modes") or [])}
                        for s in states if isinstance(s, dict) and str(s.get("entity_id", "")).startswith("light.")
                        and isinstance(s.get("attributes"), dict) and not is_group(s["attributes"])
                        and COLOR_MODES & set(s["attributes"].get("supported_color_modes") or [])),
                       key=lambda x: x["name"].lower())
        self.c["found"] = found[:200]
        ok = {f["id"] for f in self.c["found"]}
        self.c["ids"] = [i for i in self.c["ids"] if i in ok]
        self.save()
        return found

    def switch(self, on):
        """Aan: snapshot the lights, then the party colour. Uit: back to the snapshot."""
        c = self.c
        if on:
            if not c["ids"]:
                raise LightsError("Kies eerst welke lampen meedoen.")
            self._call("POST", "/api/services/scene/create", {"scene_id": SCENE, "snapshot_entities": c["ids"]})
            c["on"], self.sent = True, None
            self.err = ""
            self._turn_on(self.color, c["bright"], 1)
        else:
            was = c["on"]
            c["on"] = False
            if was:
                self._call("POST", "/api/services/scene/turn_on", {"entity_id": "scene." + SCENE, "transition": 2})
        self.save()

    def _cool_white(self, bright, transition):
        """A white cover: the coolest real white each light has. RGBW(W): only its white LED; a light with colour
        temperature (Hue): 6500 K; an RGB-only light: full red, green and blue, as near to white as it gets."""
        modes = {f["id"]: set(f.get("modes") or []) for f in self.c["found"]}
        groups = {}
        for i in self.c["ids"]:
            m = modes.get(i, set())
            kind = "rgbww" if "rgbww" in m else "rgbw" if "rgbw" in m else "temp" if "color_temp" in m else "rgb"
            groups.setdefault(kind, []).append(i)
        how = {"rgbww": {"rgbww_color": [0, 0, 0, 255, 0]}, "rgbw": {"rgbw_color": [0, 0, 0, 255]},
               "temp": {"color_temp_kelvin": COOL_K}, "rgb": {"rgb_color": [255, 255, 255]}}
        for kind, ids in groups.items():
            self._call("POST", "/api/services/light/turn_on",
                       {"entity_id": ids, "brightness_pct": round(bright), "transition": transition, **how[kind]})

    def _turn_on(self, color, bright, transition, flash=False):
        data = {"entity_id": self.c["ids"], "brightness_pct": round(bright), "transition": transition}
        if flash:
            data = {"entity_id": self.c["ids"], "flash": "long"}
        elif color == "ffffff":
            self._cool_white(bright, transition)
            data = None
        elif color and grey(color):
            data["rgb_color"], data["brightness_pct"] = WHITE, max(1, round(bright * WHITE_DIM))
        elif color:
            data["rgb_color"] = lamp_rgb(color)
        if data:
            self._call("POST", "/api/services/light/turn_on", data)
        self.sent, self.sent_at = (color, round(bright)), time.time()

    def _blink(self, times=0, secs=0):
        """Off and on again, a number of times or for a number of seconds; then back to the party colour."""
        end = time.time() + secs
        half = SLOW_S if self.c["slow"] else BLINK_S
        n = 0
        while (n < times) if times else (time.time() < end):
            self._call("POST", "/api/services/light/turn_off", {"entity_id": self.c["ids"], "transition": 0})
            time.sleep(half)
            self._turn_on(self.color, self.c["bright"], 0)
            time.sleep(half)
            n += 1

    def _bg(self, *args, fn=None, rest=False, **kw):
        self.busy = True

        def run():
            try:
                (fn or self._turn_on)(*args, **kw)
                self.err = ""
            except LightsError as e:
                self.err = str(e)
            finally:
                if rest and self.c["slow"]:
                    self.quiet_until = time.time() + SLOW_S
                self.busy = False
        threading.Thread(target=run, daemon=True, name="hub-lights").start()

    def tick(self, color, dim, moment, warm=False):
        """On every screen poll (under the Hub's lock: no network here). color: rrggbb or ""; dim: paused or a
        break; moment: a key for a bingo, the winner or midnight, "" otherwise; warm: the party is ending or on a big
        pause, so soft warm white instead of the cover's colour."""
        if re.fullmatch(r"[0-9a-f]{6}", color or ""):
            self.color = color
        c = self.c
        if not c["on"] or not c["ids"] or self.busy or time.time() < self.quiet_until:
            return
        if moment and moment != self.flashed:
            self.flashed = moment
            self.sent = None   # after the flash, the colour again
            if moment.startswith("notice-alert"):
                self._bg(fn=self._blink, secs=ALERT_S, rest=True)
            elif moment.startswith("notice"):
                self._bg(fn=self._blink, times=2, rest=True)
            else:
                self._bg("", 100, 0, flash=True, rest=True)
            return
        want = ("808080", c["bright"]) if warm else (self.color, round(c["bright"] * (DIM if dim else 1)))   # grey: warm white
        if want != self.sent and time.time() - self.sent_at >= MIN_GAP_S:
            self._bg(want[0], want[1], 3)
