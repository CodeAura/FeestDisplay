"""The Hub's own Spotify login: play, pause, skip and the volume for the whole account, on whatever device it
plays (PC, TV, phone, speaker). Web API with PKCE (no client secret), standard library only.

The login runs in a browser: Spotify sends it back to http://127.0.0.1:<hub port>/spotify/callback, which the
hub answers itself when the login is done on the hub's own computer. On a phone that address doesn't open; the
dashboard then asks to paste it, like the TV's phone page does.

Several accounts can be linked (an account switcher): all through the same Spotify app (Client ID), at most five
while that app is in Development Mode. One is active: the screens show what it plays and the dashboard controls it.
Only the host chooses the active account (in the dashboard): the hub never switches on its own.

Tokens are kept in the hub's data folder (hub.json, next to the PIN); nothing goes anywhere but Spotify.
"""
import base64
import hashlib
import json
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

ACCOUNTS = "https://accounts.spotify.com/"
API = "https://api.spotify.com/v1"
# The playlist scopes are for the party games (a playlist to vote from, bingo cards): accounts linked before 2.11
# lack them and can only use public playlists until they log in again.
SCOPES = ("user-read-playback-state user-read-currently-playing user-modify-playback-state "
          "playlist-read-private playlist-read-collaborative")


def playlist_id(text: str) -> str:
    """A playlist from a link (open.spotify.com/playlist/ID?si=...), a URI (spotify:playlist:ID) or the bare id."""
    text = (text or "").strip()
    for sep in ("/playlist/", ":playlist:"):
        if sep in text:
            text = text.split(sep, 1)[1]
    text = text.split("?", 1)[0].split("/", 1)[0].strip()
    return text if 10 <= len(text) <= 40 and text.isalnum() else ""


class SpotifyError(Exception):
    """What went wrong, in words for the dashboard."""


class Spotify:
    def __init__(self, cfg: dict, save, port: int):
        # The hub's config dict: sp_client, sp_accounts [{key, user, name, image, refresh, access, expires, scope}],
        # sp_active (a key).
        self.cfg = cfg
        self.save = save          # called (under the hub's lock) after the tokens change
        self.port = port
        self.lock = threading.RLock()
        self.pending = {}         # state -> verifier, for logins in progress
        self.player = None        # last known: {title, artist, playing, device, volume, at}
        self.player_err = ""
        self.wait_until = 0.0     # Spotify said 429 (too many requests): no calls before this time
        # One token refresh at a time: Spotify replaces the refresh token, so a second refresh at the same moment
        # with the old one gets invalid_grant, and that unlinked the account.
        self._tok_lock = threading.Lock()
        self._profiled = set()   # accounts whose name was asked this session (once, also when it failed)
        self._migrate()

    def _migrate(self):
        """Before the account switcher the one account lived in sp_refresh, sp_access, ...: make it account one."""
        accts = self.cfg.setdefault("sp_accounts", [])
        if self.cfg.get("sp_refresh") and not accts:
            accts.append({"key": secrets.token_hex(4), "user": "", "name": "", "image": "",
                          "refresh": self.cfg["sp_refresh"], "access": self.cfg.get("sp_access", ""),
                          "expires": self.cfg.get("sp_expires", 0), "scope": self.cfg.get("sp_scope", "")})
        for k in ("sp_refresh", "sp_access", "sp_expires", "sp_scope"):
            self.cfg.pop(k, None)
        if accts and not any(a["key"] == self.cfg.get("sp_active") for a in accts):
            self.cfg["sp_active"] = accts[0]["key"]
        self.cfg.pop("sp_auto", None)   # 2.10.0 could switch on its own; that is gone: you choose

    # ---------- accounts ----------
    def _accounts(self):
        return self.cfg.setdefault("sp_accounts", [])

    def active(self):
        """The active account (a dict in cfg), or None."""
        accts = self._accounts()
        return next((a for a in accts if a["key"] == self.cfg.get("sp_active")), accts[0] if accts else None)

    def _find(self, key):
        return next((a for a in self._accounts() if a["key"] == key), None)

    def accounts(self):
        """For the dashboard: who is linked, and which one is active (and whether it plays)."""
        act = self.active()
        out = []
        for a in self._accounts():
            on = act is not None and a["key"] == act["key"]
            playing = on and bool(self.player and self.player.get("playing"))
            out.append({"key": a["key"], "name": a.get("name") or "Spotify-account", "user": a.get("user", ""),
                        "image": a.get("image", ""), "active": on, "playing": playing})
        return out

    def use(self, key) -> None:
        """Make this account the active one."""
        with self.lock:
            if not self._find(key):
                raise SpotifyError("Dat account is niet (meer) gekoppeld.")
            if key != self.cfg.get("sp_active"):
                self.cfg["sp_active"] = key
                self.player = None
                self.player_err = ""
                self.save()

    def remove(self, key) -> None:
        """Unlink one account. The next one becomes active if this one was."""
        with self.lock:
            accts = self._accounts()
            a = self._find(key)
            if not a:
                return
            accts.remove(a)
            if self.cfg.get("sp_active") == key:
                self.cfg["sp_active"] = accts[0]["key"] if accts else ""
                self.player = None
            self.save()


    @property
    def redirect(self):
        return f"http://127.0.0.1:{self.port}/spotify/callback"

    # From a phone or another computer (a Hub on a server): Spotify only allows https there, so it sends the browser
    # to this page on FeestDisplay's website, which sends it straight on to the Hub's address carried in "state".
    RELAY = "https://feestdisplay.nl/callback.html"

    def linked(self):
        a = self.active()
        return bool(a and a.get("refresh") and self.cfg.get("sp_client"))

    # ---------- login ----------
    def login_url(self, client: str, hub: str = "") -> str:
        """hub: the dashboard's own address (http://192.168.1.20:8770) when it is not opened on this computer: then
        the login goes through RELAY and comes back to that address by itself, no copying and pasting."""
        verifier = secrets.token_urlsafe(48)[:64]
        state = secrets.token_urlsafe(12)
        redirect = self.redirect
        if hub:
            state += "." + base64.urlsafe_b64encode(hub.encode()).rstrip(b"=").decode()
            redirect = self.RELAY
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
        with self.lock:
            self.pending = {k: v for k, v in self.pending.items() if v[1] > time.time()}
            self.pending[state] = (verifier, time.time() + 900, client, redirect)
        return ACCOUNTS + "authorize?" + urllib.parse.urlencode({
            "response_type": "code", "client_id": client, "scope": SCOPES, "redirect_uri": redirect,
            "code_challenge_method": "S256", "code_challenge": challenge, "state": state})

    def finish(self, pasted: str) -> None:
        """The address Spotify sent the browser to (or its query). Raises SpotifyError with the reason."""
        text = pasted.strip()
        query = text.split("?", 1)[1] if "?" in text else text
        q = dict(urllib.parse.parse_qsl(query.split("#", 1)[0]))
        if q.get("error"):
            raise SpotifyError("Spotify zei: " + q["error"])
        with self.lock:
            entry = self.pending.pop(q.get("state", ""), None)
        if not q.get("code"):
            raise SpotifyError("Er staat geen code in dit adres.")
        if not entry:
            raise SpotifyError("Dit adres hoort bij een oudere login. Klik nog eens op Inloggen bij Spotify.")
        verifier, _, client, redirect = entry
        tok = self._token({"grant_type": "authorization_code", "code": q["code"], "redirect_uri": redirect,
                           "client_id": client, "code_verifier": verifier})
        # Who just logged in: the same person again only gets new tokens; someone new is added to the list.
        new = {"key": secrets.token_hex(4), "user": "", "name": "", "image": "", "refresh": "", "access": "",
               "expires": 0, "scope": ""}
        self._keep(tok, new, save=False)
        self._profile(new)
        with self.lock:
            self.cfg["sp_client"] = client
            same = next((a for a in self._accounts() if new["user"] and a.get("user") == new["user"]), None)
            if same:
                same.update({k: v for k, v in new.items() if k != "key"})
                new = same
            else:
                self._accounts().append(new)
            # Logging in means: this is the account you want now.
            self.cfg["sp_active"] = new["key"]
            self.player = None
            self.save()

    def _profile(self, acct):
        """Name, Spotify user id and picture of an account (GET /me), for the switcher."""
        try:
            st, me = self._call("GET", "/me", acct)
        except SpotifyError:
            return
        if st == 200 and me:
            images = me.get("images") or []
            acct["user"] = me.get("id", "")
            acct["name"] = me.get("display_name") or me.get("id", "")
            acct["image"] = images[0]["url"] if images and str(images[0].get("url", "")).startswith("https://") else ""

    def unlink(self):
        """Unlink the active account (the dashboard's "Ontkoppelen")."""
        a = self.active()
        if a:
            self.remove(a["key"])

    # ---------- tokens ----------
    def _token(self, form: dict, acct=None) -> dict:
        req = urllib.request.Request(ACCOUNTS + "api/token", data=urllib.parse.urlencode(form).encode(),
                                     headers={"Content-Type": "application/x-www-form-urlencoded"})
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            try:
                body = json.load(e)
            except ValueError:
                body = {}
            if e.code == 429 or e.code >= 500:
                raise SpotifyError(f"Spotify is even niet bereikbaar (fout {e.code}). De Hub probeert het zo opnieuw.")
            # Only a refresh token Spotify no longer knows means the link is gone; other errors keep the account.
            if form.get("grant_type") == "refresh_token" and body.get("error") == "invalid_grant" and acct is not None:
                name = acct.get("name") or "Dit account"
                self.remove(acct["key"])
                raise SpotifyError(f"De Spotify-koppeling van {name} is verlopen. Log opnieuw in.")
            raise SpotifyError("Spotify weigerde de login (" + (body.get("error_description") or body.get("error")
                               or str(e.code)) + "). Klopt de Redirect URI precies?")
        except OSError:
            raise SpotifyError("Spotify is niet bereikbaar vanaf deze computer.")

    def _keep(self, tok: dict, acct: dict, save=True):
        acct["access"] = tok.get("access_token", "")
        acct["expires"] = time.time() + int(tok.get("expires_in", 3600)) - 60
        if tok.get("refresh_token"):
            acct["refresh"] = tok["refresh_token"]
        if tok.get("scope"):
            acct["scope"] = tok["scope"]
        if save:
            self.save()

    def _access(self, acct, force=False) -> str:
        if not acct or not (acct.get("refresh") or acct.get("access")) or not self.cfg.get("sp_client"):
            raise SpotifyError("Koppel eerst je Spotify-account.")
        old = acct.get("access")
        if force or not old or time.time() >= acct.get("expires", 0):
            with self._tok_lock:
                # Another thread may have refreshed while this one waited: then use its token.
                if acct.get("access") == old or not acct.get("access"):
                    self._keep(self._token({"grant_type": "refresh_token", "refresh_token": acct["refresh"],
                                            "client_id": self.cfg["sp_client"]}, acct), acct, save=acct in self._accounts())
        return acct["access"]

    def _call(self, method: str, path: str, acct=None, body=None):
        """(status, json or None) for an account (the active one by default). Retries once with a fresh token."""
        acct = acct or self.active()
        if time.time() < self.wait_until:
            raise SpotifyError("Spotify vraagt de Hub even te wachten (te veel verzoeken).")
        for force in (False, True):
            data = json.dumps(body).encode() if body is not None else (b"" if method in ("PUT", "POST") else None)
            headers = {"Authorization": "Bearer " + self._access(acct, force)}
            if body is not None:
                headers["Content-Type"] = "application/json"
            req = urllib.request.Request(API + path, method=method, data=data, headers=headers)
            try:
                with urllib.request.urlopen(req, timeout=8) as r:
                    raw = r.read()
                    try:
                        return r.status, (json.loads(raw) if raw.strip() else None)
                    except ValueError:
                        return r.status, None   # a control call can answer with a bare id instead of JSON
            except urllib.error.HTTPError as e:
                if e.code == 401 and not force:
                    continue
                if e.code == 429:
                    try:
                        wait = int(e.headers.get("Retry-After") or 5)
                    except ValueError:
                        wait = 5
                    self.wait_until = time.time() + max(1, min(wait, 600))
                    raise SpotifyError("Spotify vraagt de Hub even te wachten (te veel verzoeken).")
                if e.code >= 500:
                    raise SpotifyError(f"Spotify heeft even een storing (fout {e.code}).")
                raw = e.read()
                try:
                    return e.code, json.loads(raw) if raw else None
                except ValueError:
                    return e.code, None
            except OSError:
                raise SpotifyError("Spotify is niet bereikbaar vanaf deze computer.")
        return 401, None

    # ---------- control ----------
    def control(self, cmd: str) -> None:
        """play, pause, next, previous, volume_up, volume_down on the account's active device."""
        if cmd in ("volume_up", "volume_down"):
            st, p = self._call("GET", "/me/player")
            if st == 204 or not p or not p.get("device"):
                raise SpotifyError("Er speelt nu geen Spotify op dit account.")
            vol = p["device"].get("volume_percent")
            if vol is None:
                raise SpotifyError("Het apparaat " + p["device"].get("name", "") + " laat zijn volume niet regelen.")
            vol = max(0, min(100, vol + (10 if cmd == "volume_up" else -10)))
            st, body = self._call("PUT", f"/me/player/volume?volume_percent={vol}")
        else:
            method = {"play": "PUT", "pause": "PUT", "next": "POST", "previous": "POST"}[cmd]
            st, body = self._call(method, "/me/player/" + cmd)
            if st == 404 and cmd == "pause":
                return   # after a long pause the device went idle: it is paused already
            if st == 404 and self._wake(cmd):
                return
        if st in (200, 202, 204):
            threading.Timer(0.8, self.refresh).start()
            return
        reason = ((body or {}).get("error") or {}).get("reason", "") if isinstance((body or {}).get("error"), dict) else ""
        message = ((body or {}).get("error") or {}).get("message", "") if isinstance((body or {}).get("error"), dict) else ""
        if "PREMIUM" in reason:
            raise SpotifyError("Spotify staat bediening alleen toe met Premium.")
        if st == 404 or "NO_ACTIVE_DEVICE" in reason:
            raise SpotifyError("Spotify ziet geen apparaat op dit account. Open Spotify op je telefoon, pc of tv en probeer het opnieuw.")
        if st == 403 and ("scope" in message.lower() or not (self.active() or {}).get("scope", "").count("modify")):
            raise SpotifyError("Log opnieuw in bij Spotify, dan mag de Hub de muziek bedienen.")
        if st == 403 and cmd in ("play", "pause"):
            return   # already playing / already paused: nothing to do
        raise SpotifyError(f"Spotify zei {st}" + (f" ({message})" if message else "") + ".")

    def set_volume(self, vol: int) -> None:
        """The account's volume (0 to 100), for fading out at the end of the party. Errors are ignored: not every
        device lets its volume be set, and then the music just stops."""
        try:
            vol = max(0, min(100, int(vol)))
            st, _ = self._call("PUT", f"/me/player/volume?volume_percent={vol}")
            if st < 300 and self.player:
                self.player["volume"] = vol   # known at once, not only after the next look at Spotify
        except SpotifyError:
            pass

    def _wake(self, cmd: str) -> bool:
        """After a few minutes on pause Spotify forgets the device ("no active device"). Wake the last one the account
        played on (playback moves back to it), then skip if that was asked. False when there is none to wake."""
        d, act = self.cfg.get("sp_device") or {}, self.active() or {}
        dev = d.get("id") if d.get("acct") == act.get("key") else ""   # a device of this account only
        # Not remembered (the Hub started while the music was on pause): ask Spotify which devices the account has
        # and take the active one, else the one it last played on by name, else the first that can be controlled.
        st, body = self._call("GET", "/me/player/devices")
        devices = [x for x in ((body or {}).get("devices") or []) if x.get("id") and not x.get("is_restricted")]
        if devices and not any(x["id"] == dev for x in devices):
            pick = (next((x for x in devices if x.get("is_active")), None)
                    or next((x for x in devices if d.get("name") and x.get("name") == d.get("name")), None) or devices[0])
            dev = pick["id"]
        if not dev:
            return False
        st, _ = self._call("PUT", "/me/player", body={"device_ids": [dev], "play": cmd == "play"})
        if st not in (200, 202, 204):
            return False
        if cmd in ("next", "previous"):
            time.sleep(0.6)
            self._call("POST", "/me/player/" + cmd)
        threading.Timer(0.8, self.refresh).start()
        return True

    # ---------- playlists and the queue (the party games) ----------
    def _error(self, st, body, what):
        error = (body or {}).get("error")
        message = error.get("message", "") if isinstance(error, dict) else str(error or "")
        if st == 401 or (st == 403 and "scope" in message.lower()):
            return SpotifyError("Log opnieuw in bij Spotify (bij Muziek bedienen), dan mag de Hub je afspeellijsten lezen.")
        if st == 404:
            return SpotifyError(f"{what} niet gevonden. Is de afspeellijst privé van een ander account?")
        if st == 403:
            return SpotifyError(f"Spotify geeft deze app geen toegang tot {what.lower()}"
                                " (in Development Mode alleen tot je eigen afspeellijsten).")
        return SpotifyError(f"Spotify zei {st}" + (f" ({message})" if message else "") + ".")

    def playlists(self):
        """The active account's playlists: [{id, name, count}]."""
        st, body = self._call("GET", "/me/playlists?limit=50")
        if st != 200:
            raise self._error(st, body, "Je afspeellijsten")
        out = []
        for p in (body or {}).get("items") or []:
            if not p or not p.get("id"):
                continue
            count = (p.get("items") or p.get("tracks") or {}).get("total", 0)
            out.append({"id": p["id"], "name": p.get("name", ""), "count": count})
        return out

    def playlist(self, text: str):
        """(name, [{id, uri, title, artist, art}]) of a playlist: its songs, at most 300 (podcast episodes left out)."""
        pid = playlist_id(text)
        if not pid:
            raise SpotifyError("Dat is geen afspeellijst. Plak een link als https://open.spotify.com/playlist/...")
        st, meta = self._call("GET", f"/playlists/{pid}?fields=name")
        if st != 200:
            raise self._error(st, meta, "Die afspeellijst")
        tracks, path = [], None
        for base in (f"/playlists/{pid}/items", f"/playlists/{pid}/tracks"):   # newer name first, then the old one
            st, body = self._call("GET", base + "?limit=100")
            if st == 200:
                path = base
                break
        if path is None:
            raise self._error(st, body, "De nummers van die afspeellijst")
        offset = 0
        while body and len(tracks) < 300:
            items = body.get("items") or []
            offset += len(items)   # the next page starts after what came in (Spotify may send fewer than asked)
            for it in items:
                t = (it or {}).get("item") or (it or {}).get("track") or {}
                if t.get("type", "track") != "track" or not t.get("id") or t.get("is_local"):
                    continue
                imgs = [i.get("url", "") for i in (t.get("album") or {}).get("images") or [] if i.get("url")]   # large, medium, small
                tracks.append({"id": t["id"], "uri": t.get("uri") or f"spotify:track:{t['id']}", "title": t.get("name", ""),
                               "artist": ", ".join(a.get("name", "") for a in t.get("artists") or []),
                               "art": imgs[-2 if len(imgs) > 1 else -1] if imgs else "", "big": imgs[0] if imgs else ""})   # medium for the bingo cards, large for the vote
            if not body.get("next") or not items:
                break
            st, body = self._call("GET", f"{path}?limit=100&offset={offset}")
            if st != 200:
                break
        return (meta or {}).get("name", ""), tracks

    def search(self, text: str, n: int = 8):
        """Songs for a search: [{uri, title, artist, art}], at most n (a small cover, '' when there is none)."""
        st, body = self._call("GET", "/search?type=track&limit=%d&q=%s" % (n, urllib.parse.quote(text)))
        if st != 200:
            raise self._error(st, body, "Zoeken")
        out = []
        for t in ((body or {}).get("tracks") or {}).get("items") or []:
            if not t or not t.get("uri"):
                continue
            imgs = (t.get("album") or {}).get("images") or []
            out.append({"uri": t["uri"], "title": t.get("name", ""),
                        "artist": ", ".join(a.get("name", "") for a in t.get("artists") or []),
                        "art": imgs[-1]["url"] if imgs else "",   # the smallest cover is last
                        "explicit": bool(t.get("explicit")), "secs": int(t.get("duration_ms") or 0) // 1000})
        return out

    def queue(self, uri: str) -> None:
        """Put a song at the end of the account's queue (after the Jam's songs, as Spotify does)."""
        st, body = self._call("POST", "/me/player/queue?uri=" + urllib.parse.quote(uri, safe=":"))
        if st not in (200, 202, 204):
            if st == 404:
                raise SpotifyError("Er speelt nu geen Spotify op dit account, dus er is geen wachtrij.")
            raise self._error(st, body, "De wachtrij")

    def queue_ahead(self, uri: str):
        """The songs that play before this one in the queue: their uris, or None when it isn't in there (yet)."""
        st, q = self._call("GET", "/me/player/queue")
        uris = [i.get("uri") or "" for i in (q or {}).get("queue") or [] if i] if st == 200 else []
        return uris[:uris.index(uri)] if uri in uris else None

    def _hold(self):
        """No fresh answer from Spotify: the last song stays (its position runs on) so the screens keep it,
        until it would have ended."""
        p = self.player
        if not p or not p.get("title"):
            return
        left = p.get("duration", 0) - p.get("progress", 0) - (time.time() * 1000 - p.get("progress_at", 0))
        if not p.get("playing") or left > 0:
            self.player = dict(p, at=time.time())

    def refresh(self, with_queue=False):
        """What the active account plays now: for the dashboard, and for every screen (they show its song)."""
        if not self.linked():
            self.player = None
            return
        act = self.active()
        if act is not None and not act.get("user") and act["key"] not in self._profiled:
            self._profiled.add(act["key"])
            self._profile(act)   # an account from before the switcher: fill in its name once
            if act.get("user"):
                self.save()
        self._refresh(with_queue)

    def _refresh(self, with_queue=False):
        # An error is not "nothing plays": keep the last song and say why.
        try:
            t0 = time.time()
            st, p = self._call("GET", "/me/player?additional_types=episode")
            t1 = time.time()
        except SpotifyError as e:
            self.player_err = str(e)
            self._hold()
            return
        if st not in (200, 204):
            self.player_err = f"Spotify gaf fout {st} bij het ophalen van wat er speelt."
            self._hold()
            return
        self.player_err = ""
        if st == 204 or not p or not p.get("item"):
            prev = self.player or {}
            if prev.get("title") and not prev.get("playing"):
                # Paused for a while: Spotify reports nothing any more, but the song is still the one on pause.
                self.player = dict(prev, at=time.time())
                return
            self.player = {"title": "", "artist": "", "playing": False,
                           "device": (p or {}).get("device", {}).get("name", "") if p else "", "volume": None,
                           "at": time.time()}
            return
        item = p["item"]
        artists = ", ".join(a.get("name", "") for a in item.get("artists", [])) or (item.get("show") or {}).get("name", "")
        dev = p.get("device") or {}
        if dev.get("id") and (self.cfg.get("sp_device") or {}).get("id") != dev["id"]:
            self.cfg["sp_device"] = {"id": dev["id"], "name": dev.get("name", ""),   # to wake it after a long pause
                                     "acct": (self.active() or {}).get("key", "")}
            self.save()
        images = (item.get("album") or item.get("show") or {}).get("images") or []
        prev = self.player or {}
        same = prev.get("id") == item.get("id")
        self.player = {"title": item.get("name", ""), "artist": artists, "playing": bool(p.get("is_playing")),
                       "device": dev.get("name", ""), "volume": dev.get("volume_percent"), "at": time.time(),
                       "id": item.get("id", ""), "album": (item.get("album") or {}).get("name", ""),
                       # the year the album came out ("1985-06-17", "1985"), for "Raad het jaar"; 0 when unknown
                       "year": int(y) if (y := ((item.get("album") or {}).get("release_date") or "")[:4]).isdigit() else 0,
                       "art": images[0]["url"] if images else "", "duration": int(item.get("duration_ms") or 0),
                       # where the song was at the middle of the request, in ms since the epoch (the hub's clock)
                       "progress": int(p.get("progress_ms") or 0), "progress_at": int((t0 + t1) / 2 * 1000),
                       # the same song keeps its queue until a fresh one comes in (also when that request fails)
                       "next": prev.get("next", "") if same else "",
                       "upnext": prev.get("upnext", []) if same else [],
                       # the playlist it plays from, for the QR code on the thank-you screen ("" for an album or radio)
                       "playlist": ((p.get("context") or {}).get("external_urls") or {}).get("spotify", "")
                       if (p.get("context") or {}).get("type") == "playlist" else ""}
        if with_queue or not same:
            try:
                st, q = self._call("GET", "/me/player/queue")
                if st != 200:
                    return   # no answer: Hierna stays empty until the next try, it is not wiped for good
                n = (q or {}).get("queue") or []
                # The next five on the account (a Jam's queue included), for the screens' "Komende nummers".
                up = []
                for item in n[:5]:
                    who = ", ".join(a.get("name", "") for a in item.get("artists", [])) or (item.get("show") or {}).get("name", "")
                    imgs = (item.get("album") or {}).get("images") or item.get("images") or []
                    up.append({"id": item.get("id") or "", "title": item.get("name", ""), "artist": who,
                               "art": imgs[-2 if len(imgs) > 1 else -1]["url"] if imgs else ""})   # the medium cover: Hierna shows it larger than 64 pixels
                self.player["upnext"] = up
                self.player["next"] = (up[0]["title"] + (" · " + up[0]["artist"] if up[0]["artist"] else "")) if up else ""
            except SpotifyError:
                pass
