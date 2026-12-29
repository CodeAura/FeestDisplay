"""FeestDisplay for the desktop: serves the web app on http://127.0.0.1:8769 and opens it in its own window.

Built into FeestDisplay.exe (Windows) and FeestDisplay.app in a .dmg (macOS) by PyInstaller; see desktop/README.md.
It also starts the FeestDisplay Hub (hub/): the admin dashboard for every screen, on http://<this-pc>:8770 --
unless a Hub already runs on the network: then this PC is only a screen of that Hub, so there is one dashboard
for everything. The choice is kept in desktop.json in the data folder ("Deze pc wordt de Hub" changes it).
Run from source with:  python desktop/feestdisplay_app.py

The address stays the same on every start (Spotify only accepts the exact redirect address
http://127.0.0.1:8769/index.html), and it listens on this computer only.
"""
import concurrent.futures
import functools
import http.client
import http.server
import json
import os
import pathlib
import platform
import re
import shutil
import socket
import subprocess
import sys
import threading
import time
import tkinter as tk
import urllib.error
import urllib.parse
import urllib.request
import webbrowser

PORT = 8769
URL = f"http://127.0.0.1:{PORT}/index.html"
APP = "FeestDisplay"
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))   # the home network: never through a proxy


def use_trusted_certificates():
    """HTTPS needs a list of trusted certificates. The OpenSSL inside the app looks where it was built (on a GitHub
    build machine: /Library/Frameworks/Python.framework/...), which doesn't exist on your Mac: then every https call
    (Spotify, the updater) fails. Point it at macOS's own list, else the one from certifi in the app."""
    if os.environ.get("SSL_CERT_FILE"):
        return
    import ssl
    paths = ssl.get_default_verify_paths()
    if paths.cafile or (paths.capath and os.path.isdir(paths.capath) and os.listdir(paths.capath)):
        return   # the built-in place exists (a Python installed on this computer, or Windows/Linux)
    for candidate in ("/etc/ssl/cert.pem", "/private/etc/ssl/cert.pem"):
        if os.path.isfile(candidate):
            os.environ["SSL_CERT_FILE"] = candidate
            return
    try:
        import certifi
        os.environ["SSL_CERT_FILE"] = certifi.where()
    except ImportError:
        pass


use_trusted_certificates()


def bundle_dir(name: str) -> pathlib.Path:
    if getattr(sys, "frozen", False):
        return pathlib.Path(sys._MEIPASS) / name   # unpacked by PyInstaller
    return pathlib.Path(__file__).resolve().parent.parent / name


def web_root() -> pathlib.Path:
    return bundle_dir("web")


sys.path.insert(0, str(bundle_dir("hub")))
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import feestdisplay_hub  # noqa: E402
import sp_sound  # noqa: E402
import sp_tray  # noqa: E402
import sp_window  # noqa: E402
import sp_find  # noqa: E402
import sp_update  # noqa: E402
import sp_notice  # noqa: E402
from sp_version import VERSION  # noqa: E402


def data_dir() -> pathlib.Path:
    d = feestdisplay_hub.default_data_dir()
    d.mkdir(parents=True, exist_ok=True)
    return d


def flatpak_profile(app: str) -> pathlib.Path:
    """A Flatpak browser may only write in its own folder: the profile goes there (from before 5.0 under the old name)."""
    base = pathlib.Path.home() / ".var" / "app" / app
    return base / "spotiparty" if (base / "spotiparty").exists() else base / "feestdisplay"


# On a Mac the screen's window is Chrome, and macOS only lets a program onto the home network once it is allowed to
# (Privacy, Local Network). Chrome often is not, and then the screen says the Hub doesn't answer while this app reaches it
# fine. So there the window asks this app, and the app passes it on: only what a screen reads.
VIA_APP = platform.system() == "Darwin"
SCREEN_PATHS = ("/api/screen", "/api/cover", "/api/ink", "/api/race", "/api/pijl")


def hub_for_window() -> str:
    """The address the screen's window uses for the Hub elsewhere."""
    return "" if not REMOTE else f"127.0.0.1:{PORT}" if VIA_APP else REMOTE.addr


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        if VIA_APP and REMOTE and (path in SCREEN_PATHS or re.fullmatch(r"/foto/[0-9a-f]{16}\.jpg", path)):
            return self.pass_on()
        if path != "/hub-address":
            return super().do_GET()
        body = json.dumps({"hub": hub_for_window(), "at": REMOTE.addr if REMOTE else ""}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def pass_on(self):
        """Ask the Hub elsewhere the same, and give its answer. No answer: 502."""
        try:
            with OPENER.open(f"http://{REMOTE.addr}{self.path}", timeout=4) as r:
                code, kind, body = r.status, r.headers.get("Content-Type", ""), r.read()
        except urllib.error.HTTPError as e:
            code, kind, body = e.code, e.headers.get("Content-Type", ""), e.read()
        except (OSError, ValueError, http.client.HTTPException):
            code, kind, body = 502, "application/json", b"{}"
        try:
            self.send_response(code)
            self.send_header("Content-Type", kind or "application/octet-stream")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except OSError:
            pass   # the window was closed meanwhile

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):
        pass


def already_running() -> bool:
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(("127.0.0.1", PORT)) == 0


LINUX = platform.system() == "Linux"
# Linux browsers that can open a page as an app window, installed or as a Flatpak (SteamOS, Bazzite, Fedora Atomic).
LINUX_BROWSERS = ("google-chrome-stable", "google-chrome", "chromium", "chromium-browser", "brave-browser",
                  "microsoft-edge-stable", "microsoft-edge")
LINUX_FLATPAKS = ("org.chromium.Chromium", "com.google.Chrome", "com.brave.Browser", "com.microsoft.Edge",
                  "io.github.ungoogled_software.ungoogled_chromium")


def child_env():
    """The environment for a browser or other program started from here. In the Linux build PyInstaller points
    LD_LIBRARY_PATH at the app's own libraries: a browser started with that crashes, so it gets the original."""
    env = dict(os.environ)
    if LINUX and getattr(sys, "frozen", False):
        orig = env.pop("LD_LIBRARY_PATH_ORIG", None)
        if orig is None:
            env.pop("LD_LIBRARY_PATH", None)
        else:
            env["LD_LIBRARY_PATH"] = orig
    return env


def linux_browser():
    """(command, profile folder) for a Chromium-like browser on Linux, or None."""
    for n in LINUX_BROWSERS:
        if shutil.which(n):
            return [shutil.which(n)], data_dir() / "browser"
    if shutil.which("flatpak"):
        for app in LINUX_FLATPAKS:
            if subprocess.run(["flatpak", "info", app], capture_output=True, env=child_env()).returncode == 0:
                return ["flatpak", "run", app], flatpak_profile(app)
    return None


def find_browser():
    """Edge, Chrome, Brave or Chromium: those can open a page as an app window without tabs or an address bar."""
    system = platform.system()
    if system == "Windows":
        roots = [os.environ.get(k, "") for k in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA")]
        names = [r"Microsoft\Edge\Application\msedge.exe", r"Google\Chrome\Application\chrome.exe",
                 r"BraveSoftware\Brave-Browser\Application\brave.exe"]
        candidates = [os.path.join(r, n) for r in roots if r for n in names]
    elif system == "Darwin":
        candidates = [f"{root}/Applications/{a}.app/Contents/MacOS/{a}" for root in ("", str(pathlib.Path.home()))
                      for a in ("Google Chrome", "Microsoft Edge", "Brave Browser", "Chromium")]
    else:
        return linux_browser()
    found = next((c for c in candidates if c and os.path.exists(c)), None)
    return ([found], data_dir() / "browser") if found else None


# ---------- one Hub on the network ----------
def role_file() -> pathlib.Path:
    return data_dir() / "desktop.json"


def load_role() -> dict:
    try:
        return json.loads(role_file().read_text("utf-8"))
    except (OSError, ValueError):
        return {}


def save_role(role: str, hub: str = "", name: str = "", chosen: bool = False) -> None:
    """chosen: the host picked this in the window; without it, an own Hub that was never set up keeps looking."""
    role_file().write_text(json.dumps({"role": role, "hub": hub, "name": name, "chosen": chosen}), "utf-8")


def own_pin() -> bool:
    """This computer's own Hub was set up (it has a PIN): then it is the Hub, also when others are around."""
    try:
        return bool(json.loads((data_dir() / "hub.json").read_text("utf-8")).get("pin"))
    except (OSError, ValueError, AttributeError):
        return False


class Remote:
    """The Hub this computer is a screen of. It may move (a new address from the router) while the app runs: watch() looks
    for it again, and the screen's page asks this app where it went (/hub-address)."""
    LOST_S = 300   # gone this long: a Hub with another name will do too

    def __init__(self, addr: str, name: str = "", chosen: bool = False):
        self.addr, self.name, self.chosen = addr, name, chosen   # chosen: picked in the window, so never another one
        self.answers = True

    def use(self, addr: str, name: str) -> None:
        """The host picks another Hub: an open screen follows within ten seconds."""
        self.addr, self.name, self.chosen, self.answers = addr, name, True, True
        self.save()

    def save(self) -> None:
        save_role("screen", self.addr, self.name, self.chosen)

    def watch(self, every: float = 15.0):
        misses, lost, scanned = 0, 0.0, 0.0
        while True:
            time.sleep(every)
            at = self.addr
            name = sp_find.ping(at, 3)
            if at != self.addr:   # another one was picked meanwhile
                misses, lost = 0, 0.0
                continue
            if name:
                misses, lost, self.answers = 0, 0.0, True
                if name != self.name:
                    self.name = name
                    self.save()
                continue
            now = time.monotonic()
            misses, lost = misses + 1, lost or now
            if misses < 3:
                continue
            self.answers = False
            deep = now - scanned > 60
            if deep:
                scanned = now
            found = sp_find.find("", self.name, others=not self.chosen and now - lost > self.LOST_S, deep=deep)
            if found and at == self.addr:
                self.addr, self.name = found
                self.save()
                misses, lost, self.answers = 0, 0.0, True


REMOTE = None   # the Remote, when this computer is a screen


# fs=1: the screen asks to go full screen at the start (one click or F), in a browser that can't be told to.
SCREEN_URL = URL + "?fs=1"   # with &hub=... when this PC is a screen of another Hub


def open_window():
    global SCREEN_URL
    if REMOTE:   # where the Hub is now
        SCREEN_URL = f"{URL}?" + urllib.parse.urlencode({"fs": "1", "hub": hub_for_window(), "name": platform.node() or "PC"})
    browser = find_browser()
    if browser:
        # A profile of its own: the Spotify login and settings stay with FeestDisplay, apart from your normal browser.
        browser, profile = browser
        flags = 0x08000000 if platform.system() == "Windows" else 0   # CREATE_NO_WINDOW
        # The screen must keep talking to the Hub (and run its play/pause commands) when it is behind another
        # window or minimised: without these flags Edge and Chrome slow its timers to once a minute.
        # --start-fullscreen: the party screen fills the monitor straight away (F11 / Esc leaves it).
        # --autoplay-policy: the screen's sounds (a notice, a bingo) play without a click on the screen first.
        subprocess.Popen([*browser, f"--app={SCREEN_URL}", f"--user-data-dir={profile}", "--window-size=1280,760",
                          "--start-fullscreen", "--no-first-run", "--no-default-browser-check",
                          "--autoplay-policy=no-user-gesture-required",
                          "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
                          "--disable-backgrounding-occluded-windows"], creationflags=flags, env=child_env())
    elif LINUX and firefox_kiosk():
        pass
    else:
        open_url(SCREEN_URL)


def open_url(url):
    """A page in the normal browser. On Linux via xdg-open with a clean environment (see child_env)."""
    if LINUX and shutil.which("xdg-open"):
        subprocess.Popen(["xdg-open", url], env=child_env(), start_new_session=True,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        webbrowser.open(url)


def firefox_kiosk() -> bool:
    """Linux without a Chromium-like browser (Bazzite and Fedora come with Firefox): Firefox full screen, with a
    profile of its own. False when there is no Firefox either."""
    cmd, profile = None, None
    if shutil.which("firefox"):
        cmd, profile = [shutil.which("firefox")], data_dir() / "firefox"
    elif shutil.which("flatpak") and subprocess.run(["flatpak", "info", "org.mozilla.firefox"], capture_output=True,
                                                     env=child_env()).returncode == 0:
        cmd, profile = ["flatpak", "run", "org.mozilla.firefox"], flatpak_profile("org.mozilla.firefox")
    if not cmd:
        return False
    profile.mkdir(parents=True, exist_ok=True)
    (profile / "user.js").write_text("\n".join(f'user_pref("{k}", {v});' for k, v in (
        ("browser.aboutwelcome.enabled", "false"), ("browser.shell.checkDefaultBrowser", "false"),
        ("startup.homepage_welcome_url", '""'), ("browser.startup.homepage_override.mstone", '"ignore"'),
        ("datareporting.policy.dataSubmissionPolicyBypassNotification", "true"))) + "\n", "utf-8")
    subprocess.Popen([*cmd, "--kiosk", "--new-instance", "--profile", str(profile), SCREEN_URL], env=child_env(),
                     start_new_session=True)
    return True


def linux_menu_entry():
    """The AppImage puts itself in the app menu (and so in Steam's "Add a Non-Steam Game"), pointing at wherever
    the AppImage file is now. Again at every start, so a moved file keeps working."""
    image = os.environ.get("APPIMAGE")
    if not LINUX or not image:
        return
    try:
        share = pathlib.Path(os.environ.get("XDG_DATA_HOME") or pathlib.Path.home() / ".local" / "share")
        icon = share / "icons" / "hicolor" / "128x128" / "apps" / "feestdisplay.png"
        icon.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(bundle_dir("brand") / "app" / "window-icon.png", icon)
        entry = share / "applications" / "feestdisplay.desktop"
        entry.parent.mkdir(parents=True, exist_ok=True)
        for old in (share / "applications" / "spotiparty.desktop", icon.with_name("spotiparty.png")):
            old.unlink(missing_ok=True)   # the menu entry from when the app was called SpotiParty
        exe = '"' + image.replace("\\", "\\\\").replace('"', '\\"') + '"'
        entry.write_text("[Desktop Entry]\nType=Application\nName=FeestDisplay\nGenericName=Feestscherm\n"
                         "Comment=Het feestscherm en de Hub voor je Spotify-feest\n"
                         f"Exec={exe} %U\nIcon=feestdisplay\nTerminal=false\nStartupWMClass=FeestDisplay\n"
                         "Categories=AudioVideo;Audio;Player;\n", "utf-8")
    except OSError:
        pass


# ---------- the small window ----------
MAC = platform.system() == "Darwin"
FONT = "Segoe UI" if platform.system() == "Windows" else "Helvetica Neue" if MAC else "DejaVu Sans"
MONO = "Consolas" if platform.system() == "Windows" else "Menlo" if MAC else "DejaVu Sans Mono"
THIS = "deze Mac" if MAC else "deze pc"


def font(size, *style):
    # Tk on macOS draws points at 72 dpi: a little bigger there, so it reads like on Windows.
    return (FONT, size + 3 if MAC else size, *style)


def button(parent, text, command, bg, fg, active, **kw):
    """A coloured button. On macOS a tk.Button is drawn by the system and ignores its colours (white text on a
    white button), so there it is a label that behaves like a button."""
    if not MAC:
        return tk.Button(parent, text=text, command=command, bg=bg, fg=fg, activebackground=active,
                         activeforeground=fg, relief="flat", bd=0, cursor="hand2", **kw)
    b = tk.Label(parent, text=text, bg=bg, fg=fg, cursor="pointinghand", **kw)
    b.bind("<Button-1>", lambda e: command())
    b.bind("<Enter>", lambda e: b.config(bg=active))
    b.bind("<Leave>", lambda e: b.config(bg=bg))
    return b


BG, MINT, TRACK = "#0a110b", "#a1cca5", "#1d3020"


class Progress(tk.Canvas):
    """A thin bar in the brand colours (ttk's bar ignores colours on macOS). set(0..1) fills it; busy() lets a
    piece slide back and forth when there is nothing to count (installing)."""

    def __init__(self, parent, width=300, height=6, bg=BG):
        super().__init__(parent, width=width, height=height, bg=bg, highlightthickness=0, bd=0)
        self.w, self.h = width, height
        self.create_rectangle(0, 0, width, height, fill=TRACK, width=0)
        self.fill = self.create_rectangle(0, 0, 0, height, fill=MINT, width=0)
        self.anim = None

    def set(self, fraction):
        self._stop()
        self.coords(self.fill, 0, 0, max(0.0, min(1.0, fraction)) * self.w, self.h)

    def busy(self, step=0):
        piece = self.w * 0.3
        x = (step % 120) / 120 * (self.w + piece) - piece
        self.coords(self.fill, max(0, x), 0, min(self.w, x + piece), self.h)
        self.anim = self.after(16, self.busy, step + 1)

    def _stop(self):
        if self.anim:
            self.after_cancel(self.anim)
            self.anim = None


def brand(root):
    """The window icon and the logo at the top (brand/app, from brand/feestdisplay-horizontal-reversed.svg)."""
    art = bundle_dir("brand") / "app"
    try:
        root.iconphoto(True, tk.PhotoImage(file=str(art / "window-icon.png")),
                       tk.PhotoImage(file=str(art / "window-icon-32.png")))
    except tk.TclError:
        pass
    head = tk.Frame(root, bg=BG)
    head.pack(anchor="w")
    try:
        root.logo = tk.PhotoImage(file=str(art / "window-logo.png"))   # kept on root: Tk forgets unreferenced images
        tk.Label(head, image=root.logo, bg=BG, bd=0).pack(side="left")
    except tk.TclError:
        tk.Label(head, text="FeestDisplay", fg="#ffffff", bg=BG, font=font(15, "bold")).pack(side="left")
    return head


def installing_window(version, install):
    """At start, with an update waiting: a small window while the update takes over, then this one quits so
    the installer can replace it. The new version opens by itself (and says it was updated)."""
    root = tk.Tk()
    root.title(APP)
    root.resizable(False, False)
    root.configure(bg=BG, padx=22, pady=18)
    brand(root)
    tk.Label(root, text=f"FeestDisplay wordt bijgewerkt naar versie {version}", fg="#ffffff", bg=BG,
             font=font(11, "bold")).pack(anchor="w", pady=(12, 2))
    tk.Label(root, text="Hij start zo vanzelf opnieuw.", fg="#b4c4b5", bg=BG, font=font(10)).pack(anchor="w")
    bar = Progress(root, width=340)
    bar.pack(anchor="w", pady=(12, 0))
    bar.busy()
    root.after(400, install)
    root.after(2400, root.destroy)
    root.mainloop()


def port_owner(port: int) -> str:
    """Which program listens on this TCP port ("" when unknown), for a clear message instead of a missing Hub."""
    try:
        if MAC or platform.system() == "Linux":
            out = subprocess.run(["lsof", "-nP", f"-iTCP:{port}", "-sTCP:LISTEN"], capture_output=True, text=True,
                                 timeout=5).stdout.splitlines()
            return out[1].split()[0] if len(out) > 1 else ""
        out = subprocess.run(["netstat", "-ano", "-p", "TCP"], capture_output=True, text=True, timeout=5,
                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[1].endswith(f":{port}") and parts[3] == "LISTENING":
                task = subprocess.run(["tasklist", "/FI", f"PID eq {parts[4]}", "/FO", "CSV", "/NH"], capture_output=True,
                                      text=True, timeout=5, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout
                return task.split(",")[0].strip('"') if task.strip() else ""
    except (OSError, subprocess.SubprocessError, IndexError):
        pass
    return ""


def main():
    global SCREEN_URL, REMOTE
    updated = "--updated" in sys.argv   # started again by the updater
    if already_running():
        if not updated:
            open_window()   # a second start: just another window on the running FeestDisplay
        return
    # A new version downloaded earlier: install it now, before anything starts (no party is interrupted).
    linux_menu_entry()
    upd = sp_update.Updater(VERSION, data_dir()) if sp_update.installed() else None
    if upd and not updated:
        p = upd.pending()
        if p:
            installing_window(p[0], lambda: upd.install(p[1]))
            return
    handler = functools.partial(Handler, directory=str(web_root()))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    # One Hub for the whole network. This computer is the Hub when the host said so or set its own Hub up (a PIN).
    # Otherwise it looks for one at every start: missing the real Hub once (wifi not up yet, a server that restarts) must
    # not make this computer a second Hub for good.
    cfg, sender = load_role(), None
    if not (cfg.get("role") == "hub" and (cfg.get("chosen") or own_pin())) and not (not cfg.get("role") and own_pin()):
        saved, name = (cfg.get("hub") or "", cfg.get("name") or "") if cfg.get("role") == "screen" else ("", "")
        chosen = bool(saved and cfg.get("chosen"))
        found = sp_find.find(saved, name, others=not name)
        if found:
            REMOTE = Remote(*found, chosen)
            REMOTE.save()
        elif saved:
            REMOTE = Remote(saved, name, chosen)   # the Hub is off for now: wait for it, don't become a second one
        if REMOTE:
            threading.Thread(target=REMOTE.watch, daemon=True, name="hub-watch").start()
    if platform.system() == "Windows":   # juicewrld.io may play here for a Hub elsewhere, also when this PC has a Hub of its own
        sender = feestdisplay_hub.sp_juice.Sender((lambda keep: REMOTE.addr) if REMOTE else sp_find.Others(feestdisplay_hub.PORT), platform.node())
        threading.Thread(target=sender.run, daemon=True, name="juice-sender").start()
    remote = REMOTE.addr if REMOTE else None   # "ip:port" of the Hub this computer is a screen of
    hub, hub_busy = None, None
    if remote:
        SCREEN_URL = f"{URL}?" + urllib.parse.urlencode({"fs": "1", "hub": hub_for_window(), "name": platform.node() or "PC"})
    else:
        # Right after an update the old FeestDisplay may still be letting go of port 8770: try a few seconds.
        for _ in range(12):
            try:
                hub = feestdisplay_hub.Hub(data_dir(), web_root(), static_dir=bundle_dir("hub")).start()
                break
            except OSError:
                time.sleep(0.5)
        if hub is None:
            hub_busy = port_owner(feestdisplay_hub.PORT)   # the screen still works; the window says why there's no Hub
    # The screen does not open by itself: Scherm openen in the window (or the tray menu, or the Dock icon) does.

    root = tk.Tk(className=APP)
    root.title(f"{APP} {VERSION}")
    root.resizable(False, False)
    art = bundle_dir("brand") / "app"
    try:
        root.iconphoto(True, tk.PhotoImage(file=str(art / "window-icon.png")),
                       tk.PhotoImage(file=str(art / "window-icon-32.png")))
    except tk.TclError:
        pass
    tray = None
    win = None

    def stop():
        if tray:
            tray.stop()
        if hub:
            hub.stop()
        server.shutdown()
        root.destroy()

    def music(cmd):
        def run():
            try:
                hub.spotify.control(cmd)
            except feestdisplay_hub.sp_spotify.SpotifyError as e:
                root.after(0, lambda: win.note(str(e), error=True))
        threading.Thread(target=run, daemon=True, name="music").start()

    def switch(role):
        save_role(role, chosen=role == "hub")
        return ("Opgeslagen. Sluit FeestDisplay en start hem opnieuw." if role == "hub" else
                "Opgeslagen. Bij de volgende start zoekt FeestDisplay de Hub op het netwerk.")

    def find_hubs():
        """For the list in the window: every Hub that answers a broadcast or a knock, this computer's own included."""
        with concurrent.futures.ThreadPoolExecutor(2) as ex:
            a, b = ex.submit(sp_find.broadcast), ex.submit(sp_find.scan)
            hubs = {**b.result(), **a.result()}
        if REMOTE and REMOTE.addr not in hubs and (n := sp_find.ping(REMOTE.addr)):
            hubs[REMOTE.addr] = n   # an address typed in, on another network
        mine = {f"{ip}:{hub.port}" for ip in sp_find.own_addresses()} if hub else set()
        return [(at, n, f"Draait op {THIS}" if at in mine else "In gebruik" if REMOTE and at == REMOTE.addr else "")
                for at, n in sorted(hubs.items(), key=lambda h: h[1].lower())]

    def use_hub(text):
        at = re.sub(r"^https?://", "", text.strip(), flags=re.I).split("/")[0]
        at = at if ":" in at else f"{at}:{feestdisplay_hub.PORT}"
        name = sp_find.ping(at, 3) if re.fullmatch(r"[A-Za-z0-9.-]+:\d{1,5}", at) else ""
        if not name:
            return False, "Op dat adres antwoordt geen Hub. Klopt het, en staat de Hub aan?"
        if REMOTE:
            REMOTE.use(at, name)
            return True, f"Verbonden met {name}. Een scherm dat openstaat, gaat vanzelf mee."
        save_role("screen", at, name, True)
        return True, f"Opgeslagen. Sluit FeestDisplay en start hem opnieuw: dan is {THIS} een scherm van {name}."

    def dash() -> str:
        return f"http://127.0.0.1:{hub.port}/" if hub else f"http://{REMOTE.addr}/" if REMOTE else ""

    remote_label = (REMOTE.name or remote) if remote else ""
    ctx = sp_window.Context()
    ctx.font, ctx.mono, ctx.art_dir, ctx.version, ctx.this = font, MONO, art, VERSION, THIS
    ctx.hub, ctx.remote, ctx.remote_label, ctx.hub_busy = hub, remote or "", remote_label, hub_busy
    ctx.hub_port, ctx.stop, ctx.music, ctx.switch_role = feestdisplay_hub.PORT, stop, music, switch
    ctx.find_hubs, ctx.use_hub = find_hubs, use_hub
    ctx.remote_now = lambda: (REMOTE.addr, REMOTE.name, REMOTE.answers)
    ctx.open_screen = lambda: open_screen()
    ctx.open_dashboard = (lambda: open_url(dash())) if dash() else None
    win = sp_window.Window(root, ctx)
    root.protocol("WM_DELETE_WINDOW", stop)

    # ---------- the icon in the menu bar (Mac) or next to the clock (Windows) ----------
    def show_window():
        root.deiconify()
        root.lift()
        root.attributes("-topmost", True)
        root.after(200, lambda: root.attributes("-topmost", False))
        root.focus_force()

    def setting_up():
        """The first start of this Hub: no PIN yet. Set it up in the dashboard before the screen opens."""
        return bool(hub) and not hub.cfg.get("pin")

    def open_screen():
        if setting_up():
            show_window()
            win.note("Stel eerst de Hub in: klik op Hub instellen en kies daar je PIN. Daarna opent het scherm.")
            return
        open_window()

    def tray_items():
        items = []
        if hub:
            p = hub.spotify.player if hub.spotify.linked() else None
            playing = bool(p and p.get("playing"))
            if not hub.spotify.linked():
                items.append(("Koppel Spotify in het dashboard", None, False))
            elif p and p.get("title"):
                song = f"{p['title']} – {p['artist']}" if p.get("artist") else p["title"]
                items.append((("Speelt: " if playing else "Gepauzeerd: ") + song[:60], None, False))
            else:
                items.append(("Er speelt nu niets", None, False))
            ok = hub.spotify.linked()
            items += [None, ("Vorige", lambda: music("previous"), ok),
                      ("Pauzeren" if playing else "Afspelen", lambda: music("pause" if playing else "play"), ok),
                      ("Volgende", lambda: music("next"), ok),
                      ("Volume hoger", lambda: music("volume_up"), ok),
                      ("Volume lager", lambda: music("volume_down"), ok)]
        elif remote:
            items.append((f"Scherm van de Hub {REMOTE.name or REMOTE.addr}", None, False))
        if sender and sender.reader:
            items.append(("Stuurt juicewrld.io door naar een andere Hub" if hub else "Stuurt juicewrld.io door naar de Hub", None, False))
        if setting_up():
            items += [None, ("Hub instellen (kies je PIN)", lambda: open_url(dash()), True),
                      ("Scherm openen", open_screen, False)]
        else:
            items += [None, ("Scherm openen", open_screen, True)]
        if dash() and not setting_up():
            items.append(("Dashboard openen", lambda: open_url(dash()), True))
        items += [("Venster van FeestDisplay tonen", show_window, True), None, ("FeestDisplay stoppen", stop, True)]
        return items

    tray = sp_tray.start(root, art, tray_items(), on_click=show_window)

    def tray_loop():
        if tray:
            tray.update(tray_items())
            root.after(2000, tray_loop)

    root.after(2000, tray_loop)

    # ---------- updates ----------
    if updated:
        win.note(f"Bijgewerkt naar versie {VERSION}.")
    if upd:
        bar = sp_window.Card(win.slot, fill=sp_window.CARD2)
        box = bar.inner
        bar_text = tk.Label(box, text="", fg=sp_window.TEXT, bg=sp_window.CARD2, justify="left", font=font(10),
                            wraplength=sp_window.WIDTH - 60)
        bar_text.pack(anchor="w")
        bar_prog = sp_window.Bar(box, sp_window.WIDTH - 32, bg=sp_window.CARD2, track=sp_window.LINE)
        installing = []
        busy = Progress(box, width=sp_window.WIDTH - 32, height=5, bg=sp_window.CARD2)

        def install_now():
            if upd.ready and not installing:
                installing.append(True)
                bar_text.config(text=f"Bijwerken naar versie {upd.ready[0]}… FeestDisplay start zo vanzelf opnieuw.")
                bar_btn.pack_forget()
                bar_prog.pack_forget()
                busy.pack(anchor="w", pady=(10, 0))
                busy.busy()
                root.after(400, lambda: upd.install(upd.ready[1]))
                root.after(2400, stop)

        bar_btn = sp_window.Button(box, "Nu bijwerken", install_now, font(10, "bold"), bg=sp_window.CARD2,
                                   padx=14, pady=6)
        # A sound when an update is ready, once for each version; the switch stands where you hear it.
        bell = sp_sound.Bell(data_dir(), None if platform.system() == "Windows" else sp_update._clean_env())

        def bell_text():
            bar_bell.config(text="Geluidje bij een update uitzetten" if bell.on else "Geluidje bij een update aanzetten")

        def bell_switch():
            bell.switch(not bell.on)
            bell_text()

        bar_bell = sp_window.link(box, "", bell_switch, font(9), bg=sp_window.CARD2)
        bell_text()
        # A message from the makers (hub/sp_notice.py), e.g. "download the new version and install it again"
        shown = {}

        def open_notice():
            if shown.get("url"):
                open_url(shown["url"])

        bar_link = sp_window.Button(box, "Downloaden", open_notice, font(10, "bold"), bg=sp_window.CARD2,
                                    padx=14, pady=6)

        def check_loop():
            while True:
                upd.check()
                # GitHub's limit is 60 checks an hour per home network: after a failed check, 30 minutes, not 6 hours.
                threading.Event().wait(1800 if upd.failed else 6 * 3600)

        threading.Thread(target=check_loop, daemon=True, name="updater").start()

        def show():
            if ctx.hub:   # the dashboard says it too, with a sound
                ctx.hub.ready_update = upd.ready[0] if upd.ready else ""
            if not upd.ready or upd.progress or installing:
                bar_bell.pack_forget()
            note = sp_notice.notice.get(VERSION, "app")
            if not (note and note["url"]) or upd.progress or upd.ready or installing:
                bar_link.pack_forget()
            if installing:
                pass
            elif upd.progress:
                done, total = upd.progress
                pct = f" {done * 100 // total}%" if total else ""
                bar_text.config(text=(upd.status or "Update wordt gedownload…") + pct)
                bar_btn.pack_forget()
                bar_prog.pack(anchor="w", pady=(10, 0))
                bar_prog.set(done / total if total else 0)
                bar.pack(pady=(12, 0))
            elif upd.ready:
                bar_prog.pack_forget()
                bar_text.config(text=f"Versie {upd.ready[0]} staat klaar. Hij wordt bij de volgende start vanzelf "
                                     "geïnstalleerd, of nu (de muziek stopt even).")
                bar_btn.pack(anchor="w", pady=(10, 0))
                bar_bell.pack(anchor="w", pady=(8, 0))
                bar.pack(pady=(12, 0))
                bell.ready(upd.ready[0])
            elif upd.status:
                bar_text.config(text=upd.status)
                bar_btn.pack_forget()
                bar.pack(pady=(12, 0))
            elif note:
                bar_text.config(text=note["text"])
                bar_btn.pack_forget()
                bar_prog.pack_forget()
                if note["url"]:
                    shown["url"] = note["url"]
                    bar_link.pack(anchor="w", pady=(10, 0))
                bar.pack(pady=(12, 0))
            else:
                bar.pack_forget()
            root.after(300 if upd.progress else 2000, show)

        show()
    if MAC:
        # Dock icon of the running app clicked: open the screen again. Cmd+Q: stop like the Stop button.
        root.createcommand("::tk::mac::ReopenApplication", open_screen)
        root.createcommand("::tk::mac::Quit", stop)
    root.mainloop()


def check_https() -> int:
    """FeestDisplay --check-https: can this build reach Spotify and GitHub over https? For testing a build."""
    import ssl
    print("certificaten:", os.environ.get("SSL_CERT_FILE") or ssl.get_default_verify_paths())
    bad = 0
    for url in ("https://accounts.spotify.com/", "https://api.github.com/"):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": APP}), timeout=10) as r:
                print("ok  ", url, r.status)
        except urllib.error.HTTPError as e:
            print("ok  ", url, e.code)   # an answer, so https itself works
        except Exception as e:  # noqa: BLE001
            print("FOUT", url, e)
            bad += 1
    return 1 if bad else 0


if __name__ == "__main__":
    if "--check-https" in sys.argv:
        sys.exit(check_https())
    main()
