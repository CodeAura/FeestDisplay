"""A message from the maintainers, switched on from afar: "download the new version and install it again".

For what the auto-updater can't do by itself (a new name, a new signature, a new installer format), the app window and
the Hub dashboard show a bar with a short text and a button. The text lives in notice.json in the repository:

    {"notices": [{"id": "reinstall-5.1", "below": "5.1.0", "for": ["app", "hub"],
                  "text": "Download de nieuwe versie en installeer hem opnieuw.", "button": "Downloaden",
                  "url": "https://github.com/CodeAura/FeestDisplay/releases/latest"}]}

A notice shows on copies older than "below" (no "below": on every copy), where "for" says: "app" is the desktop
app's window, "hub" the dashboard. The first notice that applies wins. A link may only go to the project's own pages.
Fetched in the background, at most every 6 hours; offline or a broken file means: no notice.
"""
import json
import os
import re
import threading
import time
import urllib.request

URL = os.environ.get("FEESTDISPLAY_NOTICE_URL", "https://raw.githubusercontent.com/CodeAura/FeestDisplay/main/notice.json")
LINKS = ("https://github.com/CodeAura/", "https://feestdisplay.nl/", "https://www.feestdisplay.nl/",
         "https://spotiparty.gitbook.io/")
EVERY = 6 * 3600


def parse(v):
    """'5.0.1' or 'v5.0.1' -> (5, 0, 1); anything else -> ()."""
    m = re.fullmatch(r"v?(\d+)\.(\d+)\.(\d+)", str(v or "").strip())
    return tuple(map(int, m.groups())) if m else ()


def pick(data, version, where):
    """The notice for this copy, as {"id", "text", "button", "url"}, or None."""
    have = parse(version)
    for n in (data or {}).get("notices", []) if isinstance(data, dict) else []:
        if not isinstance(n, dict) or not str(n.get("text", "")).strip():
            continue
        if where not in (n.get("for") or ["app", "hub"]):
            continue
        below = parse(n.get("below"))
        if n.get("below") and (not below or not have or have >= below):
            continue
        url = str(n.get("url", ""))
        if url and not url.startswith(LINKS):
            url = ""
        return {"id": str(n.get("id") or n["text"])[:80], "text": str(n["text"]).strip()[:300],
                "button": str(n.get("button") or "Downloaden")[:30] if url else "", "url": url}
    return None


class Notice:
    def __init__(self, url=URL):
        self.url, self.data, self.at, self.lock = url, None, 0.0, threading.Lock()

    def fetch(self):
        """Read notice.json now (blocking). Keeps the last good copy when it fails."""
        try:
            req = urllib.request.Request(self.url, headers={"User-Agent": "FeestDisplay-Notice", "Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=10) as r:
                data = json.loads(r.read(64 * 1024).decode("utf-8"))
            with self.lock:
                self.data = data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            pass

    def get(self, version, where):
        """The notice for this copy from the last fetch; starts a new fetch in the background when due."""
        t = time.time()
        if t - self.at >= EVERY:
            self.at = t
            threading.Thread(target=self.fetch, daemon=True, name="notice").start()
        with self.lock:
            return pick(self.data, version, where)


notice = Notice()
