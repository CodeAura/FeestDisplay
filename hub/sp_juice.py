"""FeestDisplay Hub: juicewrld.io as the music source, played on a Windows PC: the Hub's own, or one that is a screen of
this Hub and passes on what plays (Sender, in the desktop app).

The site (in a browser, or its Windows app) tells Windows what it plays, as every player does; a hidden Windows
PowerShell reads that. The Hub only reads: nothing here plays, pauses or skips.

Cover, era, year and timed lyrics: the public API of https://juicewrld.io (no key). Only a song's title is sent.
"""
import json
import os
import platform
import re
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

API = "https://juicewrld.io/api/v1"
FRESH_S = 5     # the script writes twice a second


class JuiceError(Exception):
    pass


# Until the Hub (process %d) is gone, every half second one line: a JSON list of what plays or is paused on this PC. Windows PowerShell 5.1 only: 7 cannot read WinRT.
SCRIPT = r"""
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op, $type) {
  $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  if (-not $t.Wait(3000)) { throw 'timeout' }
  $t.Result
}
$M = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$P = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$mgr = Wait-Op ($M::RequestAsync()) $M
$hub = Get-Process -Id %d
while (-not $hub.HasExited) {
  $rows = @(foreach ($s in $mgr.GetSessions()) {
    try {
      $i = Wait-Op ($s.TryGetMediaPropertiesAsync()) $P
      $t = $s.GetTimelineProperties()
      @{ app = $s.SourceAppUserModelId; title = $i.Title; artist = $i.Artist
         playing = "$($s.GetPlaybackInfo().PlaybackStatus)" -eq 'Playing'
         pos = $t.Position.TotalMilliseconds; length = $t.EndTime.TotalMilliseconds
         at = $t.LastUpdatedTime.ToUnixTimeMilliseconds() }
    } catch {}
  })
  [Console]::WriteLine((ConvertTo-Json -InputObject $rows -Compress))
  Start-Sleep -Milliseconds 500
}
"""


covers = {}     # name -> jpg


def _norm(s):
    return re.sub(r"[\W_]+", "", s.lower())


def pick(rows):
    """The song of the site among everything that plays on this PC, or None. JuiceTheKidd was his first name; Spotify
    can play him too, but that is another source."""
    mine = [r for r in rows if r.get("title") and re.search("juicewrld|juicethekidd", _norm(r.get("artist") or ""))
            and "spotify" not in (r.get("app") or "").lower()]
    return max(mine, key=lambda r: (r["playing"], r["at"]), default=None)


def _get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "FeestDisplay"})
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.loads(r.read(2_000_000))


def cover(name):
    """A cover of the site: its server doesn't let a screen read the picture, and the screen takes its colour from it."""
    if not re.fullmatch(r"[0-9a-f]{40}\.jpg", name):
        return None
    if name not in covers:
        req = urllib.request.Request("https://juicewrld.io/art/" + name, headers={"User-Agent": "FeestDisplay"})
        with urllib.request.urlopen(req, timeout=5) as r:
            raw = r.read(5_000_000)
        if len(covers) > 30:
            covers.clear()
        covers[name] = raw
    return covers[name]


def details(title, length_ms):
    """{art, album, year, lrc} of a song: the version closest in length, as titles come back in many versions."""
    found = _get("/songs?" + urllib.parse.urlencode({"q": title, "limit": 20})).get("data") or []
    gap = lambda s: abs(((s.get("duration") or {}).get("seconds") or 0) - length_ms / 1000)
    # Of equal lengths: the same title first, then one with lyrics.
    s = min(found, key=lambda s: (round(gap(s)), _norm(s["title"]) != _norm(title), not s.get("hasLyrics")), default=None)
    if not s or gap(s) > 3:
        return {}
    dates = s.get("dates") or {}
    day = next((d["date"] for k in ("released", "recorded") if (d := dates.get(k)) and d.get("date")), "")
    return {"art": s.get("cover") or "", "album": s.get("era") or "", "year": int(day[:4]) if day[:4].isdigit() else 0,
            "lrc": f"{API}/songs/{urllib.parse.quote(s['id'])}/lyrics?format=lrc" if s.get("hasLyrics") else ""}


class Juice:
    lib = None      # no DJ library
    via = "windows"

    def __init__(self):
        self.proc, self.rows, self.heard, self.started = None, [], 0.0, 0.0
        self.last, self.song = None, None
        self.remote = {}    # a PC that passes its music on -> (when, its name, its row or None)
        self.pc = ""        # the PC the song comes from; "": this one

    def load(self):
        """Starts the reader when it isn't running (any more)."""
        if platform.system() != "Windows" or (self.proc and self.proc.poll() is None) or time.time() - self.started < 10:
            return
        self.started = time.time()
        self.proc = subprocess.Popen(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", SCRIPT % os.getpid()],
                                     stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                     creationflags=subprocess.CREATE_NO_WINDOW)
        threading.Thread(target=self._listen, args=(self.proc,), daemon=True, name="hub-juice").start()

    def _listen(self, proc):
        for line in proc.stdout:
            try:
                self.hear(json.loads(line))
            except ValueError:
                pass

    def hear(self, rows):
        s = pick(rows)
        key = s and (s["title"], round(s["length"]))
        if key == self.last:   # twice the same: right after a change the length can still be the last song's
            self.song = s
        self.last, self.heard = key, time.time()

    def feed(self, pc, name, song):
        """What another PC plays now, as its own read() said it; None: nothing."""
        self.remote = {k: v for k, v in self.remote.items() if time.time() - v[0] <= FRESH_S}
        if pc not in self.remote and len(self.remote) >= 5:
            return
        row = None
        if isinstance(song, dict):
            length = max(0.0, min(float(song.get("duration") or 0), 864e5))
            row = pick([{"app": "", "title": str(song.get("title") or "")[:200], "artist": str(song.get("artist") or "")[:200],
                         "playing": song.get("playing") is True, "length": length, "at": time.time() * 1000, "pc": pc, "name": name,
                         "pos": max(0.0, min(float(song.get("progress") or 0), length or 864e5))}])
        self.remote[pc] = (time.time(), name, row)

    def stop(self):
        if self.proc and self.proc.poll() is None:
            self.proc.kill()

    def read(self):
        """As VirtualDJ.read. None: nothing of the site plays; a JuiceError text is for the host."""
        now, here = time.time(), platform.system() == "Windows"
        others = [v for v in list(self.remote.values()) if now - v[0] <= FRESH_S]
        own = here and now - self.heard <= FRESH_S
        if not own and not others:
            if not here:
                raise JuiceError("Er stuurt nu geen pc muziek door. Start FeestDisplay op de Windows-pc waar juicewrld.io speelt.")
            if now - self.started < 10:   # just started
                return None
            raise JuiceError("Windows vertelt niet wat er speelt. Start FeestDisplay opnieuw.")
        rows = [v[2] for v in others if v[2]] + ([{**self.song, "pc": "", "name": ""}] if own and self.song else [])
        # Two PCs playing: the one that was on the screens stays there.
        s = max(rows, key=lambda r: (r["playing"], r["pc"] == self.pc, r["at"]), default=None)
        if not s:
            return None
        self.pc, self.via = s["pc"], s["name"] or "windows"
        pos = s["pos"] + (time.time() * 1000 - s["at"] if s["playing"] else 0)
        return {"title": s["title"], "artist": s["artist"], "playing": s["playing"], "duration": int(s["length"]),
                "progress": int(max(0, min(pos, s["length"] or pos)))}

    def details(self, song):
        return details(song["title"], song["duration"])


class Sender:
    """In the desktop app on a Windows PC, for a Hub elsewhere (a server, a Raspberry Pi): passes on what juicewrld.io plays
    here, while that Hub has it as its source."""
    def __init__(self, address, name):
        self.address, self.name, self.id = address, name, uuid.uuid4().hex
        # address(keep): "ip:port" of the Hub ("": none). keep: it takes the music now, so no other one.
        self.reader, self.misses = None, 0

    def run(self):
        while True:
            time.sleep(self.step())

    def step(self):
        """One message to the Hub. Returns how many seconds until the next."""
        at = self.address(self.reader is not None)
        if not at:
            return 30
        body = {"name": self.name}
        if self.reader:
            self.reader.load()
            try:
                body["song"] = self.reader.read()
            except JuiceError:   # Windows doesn't say: then neither do we
                pass
        req = urllib.request.Request(f"http://{at}/api/juice", json.dumps(body).encode(),
                                     {"Content-Type": "application/json", "X-FeestDisplay-PC": self.id})
        try:
            with urllib.request.urlopen(req, timeout=4) as r:
                want = json.loads(r.read(4000))["want"] is True
        except urllib.error.HTTPError:   # an older Hub doesn't know this
            self._off()
            return 60
        except (OSError, ValueError, KeyError, TypeError):
            self.misses += 1
            if self.reader and self.misses < 5:   # a hiccup of the wifi
                return 2
            self._off()
            return 10
        self.misses = 0
        if want:
            self.reader = self.reader or Juice()
            return 1
        self._off()
        return 10

    def _off(self):
        if self.reader:
            self.reader.stop()
        self.reader = None
