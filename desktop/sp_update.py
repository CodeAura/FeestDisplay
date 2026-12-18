"""Auto-update for the desktop app (Windows, macOS, Linux): the newest GitHub release, downloaded in the background.

Only for an installed copy: on Windows FeestDisplay.exe as the setup installed it (next to unins000.exe), on macOS
FeestDisplay.app in a folder this user may write to (Applications), not run from the .dmg or from a quarantine
copy; on Linux the AppImage file, where this user may replace it. A copy run from source or a loose .exe is never
touched. The flow:
  1. At start and every 6 hours: ask GitHub for the latest release of CodeAura/FeestDisplay.
  2. Newer than this version and it has this platform's file: download it to <data>/update/.
       Windows: FeestDisplay-Setup-<version>.exe
       macOS:   FeestDisplay-macos-<apple-silicon|intel>.dmg (saved as FeestDisplay-<version>-macos-<arch>.dmg)
       Linux:   FeestDisplay-linux-x86_64.AppImage (saved as FeestDisplay-<version>-linux-x86_64.AppImage)
  3. Install: at the next start of FeestDisplay by itself (before the Hub starts, so no party is interrupted),
     or at once with "Nu bijwerken". Then FeestDisplay starts again.
       Windows: the setup runs silently.
       macOS: a small script waits for FeestDisplay to quit, mounts the .dmg, checks the app in it (signature,
       bundle id, version), swaps it for the old one and opens it. If any check fails the old app stays.
       Linux: a small script waits for FeestDisplay to quit, puts the new AppImage in the old one's place and starts it.

Until 4.6 the app was called SpotiParty, and so was the repository. Those updaters only take files named SpotiParty-*
from download links under CodeAura/SpotiParty: since the repository moved to CodeAura/FeestDisplay (after 5.0.0) they
no longer update, and those copies need one manual download. This updater accepts both names, as GitHub forwards the
old one. .github/workflows/desktop.yml still attaches each file under the old name too. On macOS the first update from
here also renames SpotiParty.app to FeestDisplay.app.
"""
import base64
import json
import os
import pathlib
import platform
import re
import shlex
import subprocess
import sys
import urllib.request

REPO = "CodeAura/FeestDisplay"
REPOS = (REPO, "CodeAura/SpotiParty")   # the old name: GitHub forwards it, and older downloads came from there
API = os.environ.get("FEESTDISPLAY_UPDATE_API", f"https://api.github.com/repos/{REPO}/releases/latest")
# When the API says no (60 asks an hour per home network): the release page forwards to the newest tag, without a limit.
PAGE = os.environ.get("FEESTDISPLAY_UPDATE_PAGE", f"https://github.com/{REPO}/releases/latest")
BUNDLE_ID = "io.github.codeaura.spotiparty"   # unchanged: macOS and the old updater know the app by it
MIN_SIZE = 2_000_000   # a real setup or .dmg is 11-14 MB: anything much smaller is an error page, not an update
MAC = sys.platform == "darwin"
LINUX = sys.platform.startswith("linux")
LINUX_ARCH = platform.machine() or "x86_64"   # only x86_64 is built (PCs, Steam Deck)
TEST = bool(os.environ.get("FEESTDISPLAY_UPDATE_TEST"))


def mac_arch() -> str:
    return "apple-silicon" if platform.machine() == "arm64" else "intel"


if MAC:
    REMOTE = re.compile(rf"^FeestDisplay-macos-{mac_arch()}\.dmg$")           # the release asset
    LOCAL = re.compile(rf"^FeestDisplay-(\d+\.\d+\.\d+)-macos-{mac_arch()}\.dmg$")   # the downloaded copy
    LOCAL_GLOB = "FeestDisplay-*-macos-*.dmg"
elif LINUX:
    REMOTE = re.compile(rf"^FeestDisplay-linux-{re.escape(LINUX_ARCH)}\.AppImage$")
    LOCAL = re.compile(rf"^FeestDisplay-(\d+\.\d+\.\d+)-linux-{re.escape(LINUX_ARCH)}\.AppImage$")
    LOCAL_GLOB = "FeestDisplay-*-linux-*.AppImage"
else:
    REMOTE = re.compile(r"^FeestDisplay-Setup-(\d+\.\d+\.\d+)\.exe$")
    LOCAL = REMOTE
    LOCAL_GLOB = "FeestDisplay-Setup-*.exe"


def parse(v: str):
    m = re.match(r"^v?(\d+)\.(\d+)\.(\d+)", (v or "").strip())
    return tuple(int(x) for x in m.groups()) if m else (0, 0, 0)


def app_bundle():
    """macOS: the FeestDisplay.app this process runs from, or None."""
    exe = pathlib.Path(sys.executable).resolve()
    app = exe.parent.parent.parent   # FeestDisplay.app/Contents/MacOS/FeestDisplay
    return app if app.suffix == ".app" and exe.parent.name == "MacOS" else None


def installed() -> bool:
    """An installed copy that an update can replace."""
    if not getattr(sys, "frozen", False):
        return TEST and not MAC
    if MAC:
        app = app_bundle()
        if not app:
            return False
        where = str(app)
        # Run from the .dmg, or from macOS's read-only quarantine copy (App Translocation): leave it alone.
        if where.startswith("/Volumes/") or "/AppTranslocation/" in where:
            return False
        return os.access(app.parent, os.W_OK) and os.access(app, os.W_OK)
    if sys.platform == "win32":
        return (pathlib.Path(sys.executable).parent / "unins000.exe").exists()
    if LINUX:
        image = appimage()
        return bool(image) and os.access(image, os.W_OK) and os.access(image.parent, os.W_OK)
    return False


def appimage():
    """Linux: the AppImage file this process runs from (its runtime says where), or None."""
    p = os.environ.get("APPIMAGE")
    return pathlib.Path(p) if p and os.path.isfile(p) else None


class Updater:
    def __init__(self, version: str, folder: pathlib.Path):
        self.version = version
        self.folder = folder / "update"
        self.status = ""          # what the window shows
        self.ready = None         # (version, path of the downloaded update)
        self.progress = None      # (bytes so far, total bytes or 0) while an update downloads
        self.failed = False       # the last check didn't reach GitHub: check again sooner

    # ---------- what is already here ----------
    def pending(self):
        """A downloaded update newer than this version: (version, path), or None. Older ones are removed."""
        best = None
        for f in self.folder.glob(LOCAL_GLOB) if self.folder.exists() else []:
            m = LOCAL.match(f.name)
            if not m or parse(m.group(1)) <= parse(self.version) or f.stat().st_size < MIN_SIZE:
                try:
                    f.unlink()
                except OSError:
                    pass
                continue
            if not best or parse(m.group(1)) > parse(best[0]):
                best = (m.group(1), f)
        return best

    def _release(self):
        """The newest release: from the API, or else the tag the release page forwards to, with the file names
        the release always has (.github/workflows/desktop.yml), without their sizes."""
        try:
            req = urllib.request.Request(API, headers={"Accept": "application/vnd.github+json",
                                                       "User-Agent": "FeestDisplay-Updater"})
            with urllib.request.urlopen(req, timeout=15) as r:
                return json.load(r)
        except (OSError, ValueError):
            req = urllib.request.Request(PAGE, method="HEAD", headers={"User-Agent": "FeestDisplay-Updater"})
            with urllib.request.urlopen(req, timeout=15) as r:
                tag = r.geturl().rstrip("/").rsplit("/tag/", 1)[-1]
            if not re.match(r"^v\d+\.\d+\.\d+$", tag):
                raise ValueError(f"no release tag in {tag!r}")
            v = tag[1:]
            name = (f"FeestDisplay-macos-{mac_arch()}.dmg" if MAC else f"FeestDisplay-linux-{LINUX_ARCH}.AppImage"
                    if LINUX else f"FeestDisplay-Setup-{v}.exe")
            return {"tag_name": tag, "assets": [{"name": name, "browser_download_url":
                                                 f"https://github.com/{REPO}/releases/download/{tag}/{name}"}]}

    def _asset(self, rel, latest):
        """This platform's file in the release, and the name to save it under."""
        for a in rel.get("assets", []):
            m = REMOTE.match(a.get("name", ""))
            if not m:
                continue
            if MAC:
                return a, f"FeestDisplay-{latest}-macos-{mac_arch()}.dmg"
            if LINUX:
                return a, f"FeestDisplay-{latest}-linux-{LINUX_ARCH}.AppImage"
            if parse(m.group(1)) == parse(latest):
                return a, a["name"]
        return None, None

    # ---------- GitHub ----------
    def check(self):
        """Download the newest update when there is one. Returns (version, path) or None. Never raises."""
        self.failed = False
        try:
            rel = self._release()
            if rel.get("draft") or rel.get("prerelease"):
                return self.pending()
            latest = ".".join(map(str, parse(rel.get("tag_name", ""))))
            if parse(latest) <= parse(self.version):
                self.status = ""
                return self.pending()
            asset, name = self._asset(rel, latest)
            if not asset:
                return self.pending()   # released without this platform's file (yet)
            have = self.pending()
            if have and parse(have[0]) >= parse(latest):
                self.ready = have
                return have
            url = asset["browser_download_url"]
            if not url.startswith(tuple(f"https://github.com/{r}/releases/download/" for r in REPOS)) and not TEST:
                return self.pending()
            self.folder.mkdir(parents=True, exist_ok=True)
            dest = self.folder / name
            part = dest.with_suffix(".part")
            self.status = f"Update {latest} wordt gedownload…"
            req = urllib.request.Request(url, headers={"User-Agent": "FeestDisplay-Updater"})
            with urllib.request.urlopen(req, timeout=60) as r, open(part, "wb") as out:
                total = int(asset.get("size") or r.headers.get("Content-Length") or 0)
                done = 0
                self.progress = (0, total)
                while True:
                    chunk = r.read(1 << 16)
                    if not chunk:
                        break
                    out.write(chunk)
                    done += len(chunk)
                    self.progress = (done, total)
            self.progress = None
            if part.stat().st_size < MIN_SIZE or (asset.get("size") and part.stat().st_size != asset["size"]):
                part.unlink()
                self.status = ""
                return self.pending()
            os.replace(part, dest)
            self.ready = (latest, dest)
            return self.ready
        except Exception:   # offline, GitHub rate limit, disk full: try again later
            self.failed = True
            self.progress = None
            if self.status.startswith("Update"):
                self.status = ""
            return self.pending()

    # ---------- install ----------
    def install(self, update: pathlib.Path, reopen: bool = False) -> None:
        """Install in a separate process and start FeestDisplay again afterwards.
        reopen: also open the screen window again (an update at start, before any window was open; with
        "Nu bijwerken" the window that is open reconnects by itself).
        The caller stops this FeestDisplay right after, so the update can replace it."""
        if MAC:
            return self._install_mac(update, reopen)
        if LINUX:
            return self._install_linux(update, reopen)
        exe = pathlib.Path(sys.executable)

        def ps(text) -> str:   # a PowerShell string literal
            return "'" + str(text).replace("'", "''") + "'"

        # PowerShell (in every Windows 10/11), as one encoded block: no quoting for cmd to get wrong.
        # 1. Wait until this FeestDisplay.exe has quit (the program and its unpacker, and any other copy of it);
        #    after 30 s stop it: the setup can't replace a running .exe, and the Restart Manager the setup asks
        #    for can't always close it (on Windows on ARM it gives up on the emulator's cache).
        # 2. Install with only the setup's progress window (no questions). A setup that fails is removed, so the
        #    next start doesn't try it again.
        # 3. Start the new version (the old one again if the setup failed), always.
        script = f"""$ErrorActionPreference = 'SilentlyContinue'
$old = {{ Get-Process -Name FeestDisplay, SpotiParty | Where-Object {{ $_.Path -eq {ps(exe)} }} }}
& $old | Wait-Process -Timeout 30
& $old | Stop-Process -Force
Start-Sleep -Seconds 1
$p = Start-Process -FilePath {ps(update)} -ArgumentList '/SILENT','/SUPPRESSMSGBOXES','/NORESTART','/CLOSEAPPLICATIONS' -Wait -PassThru
if (-not $p -or $p.ExitCode -ne 0) {{ Remove-Item -LiteralPath {ps(update)} -Force }}
$new = {ps(exe.with_name("FeestDisplay.exe"))}
if (-not (Test-Path -LiteralPath $new)) {{ $new = {ps(exe)} }}
Start-Process -FilePath $new -ArgumentList {"'--updated','--open'" if reopen else "'--updated'"}
"""
        encoded = base64.b64encode(script.encode("utf-16-le")).decode()
        # Without PyInstaller's own variables, else the new FeestDisplay.exe looks for this one's unpacked files.
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("_PYI_", "_MEIPASS"))}
        env["PYINSTALLER_RESET_ENVIRONMENT"] = "1"
        subprocess.Popen(["powershell.exe", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
                          "-WindowStyle", "Hidden", "-EncodedCommand", encoded],
                         env=env, close_fds=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                         stderr=subprocess.DEVNULL,
                         creationflags=0x08000000 | 0x00000200)   # no window, own process group

    def _install_mac(self, dmg: pathlib.Path, reopen: bool = False) -> None:
        app = app_bundle()
        m = LOCAL.match(dmg.name)
        if not app or not m:
            return
        version = m.group(1)
        q = shlex.quote
        script = self.folder / "install-mac.sh"
        log = self.folder / "install-mac.log"
        # Plain sh, only tools every Mac has. Every failure ends with the old app opened again.
        script.write_text(f"""#!/bin/sh
APP={q(str(app))}
TO={q(str(app.with_name("FeestDisplay.app") if app.name == "SpotiParty.app" else app))}
DMG={q(str(dmg))}
WANT={q(version)}
MNT="$(mktemp -d /tmp/feestdisplay-update.XXXXXX)"
reopen() {{ open -a "$APP" --env HOME="$HOME" --args --updated{' --open' if reopen else ''}; }}
# A rejected update is removed: the next check downloads it again instead of retrying it at every start.
fail() {{ echo "update failed: $1"; hdiutil detach "$MNT" -quiet -force 2>/dev/null; rmdir "$MNT" 2>/dev/null; rm -f "$DMG"; reopen; exit 1; }}
# Wait for FeestDisplay to quit (at most 30 s).
i=0; while kill -0 {os.getpid()} 2>/dev/null && [ $i -lt 60 ]; do sleep 0.5; i=$((i+1)); done
hdiutil attach "$DMG" -nobrowse -readonly -noautoopen -mountpoint "$MNT" -quiet || fail "mount"
NEW="$MNT/FeestDisplay.app"
[ -d "$NEW" ] || fail "no app in dmg"
ID="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$NEW/Contents/Info.plist" 2>/dev/null)"
VER="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$NEW/Contents/Info.plist" 2>/dev/null)"
[ "$ID" = {q(BUNDLE_ID)} ] || fail "bundle id $ID"
[ "$VER" = "$WANT" ] || fail "version $VER, expected $WANT"
codesign --verify --deep --strict "$NEW" || fail "signature"
rm -rf "$APP.new" "$APP.old"
ditto "$NEW" "$APP.new" || fail "copy"
hdiutil detach "$MNT" -quiet -force; rmdir "$MNT" 2>/dev/null
mv "$APP" "$APP.old" || {{ rm -rf "$APP.new"; reopen; exit 1; }}
[ "$TO" != "$APP" ] && [ -e "$TO" ] && TO="$APP"   # there is a FeestDisplay.app already: leave that one alone
if mv "$APP.new" "$TO"; then rm -rf "$APP.old"; APP="$TO"; else mv "$APP.old" "$APP"; fi
xattr -dr com.apple.quarantine "$APP" 2>/dev/null
rm -f "$DMG"
echo "updated to $WANT"
reopen
""")
        script.chmod(0o755)
        with open(log, "w") as out:
            subprocess.Popen(["/bin/sh", str(script)], stdout=out, stderr=subprocess.STDOUT,
                             stdin=subprocess.DEVNULL, start_new_session=True, close_fds=True)

    def _install_linux(self, new: pathlib.Path, reopen: bool = False) -> None:
        image = appimage()
        m = LOCAL.match(new.name)
        if not image or not m:
            return
        # An AppImage is an ELF program with "AI" and type 2 at byte 8. Anything else is not installed, and removed.
        with open(new, "rb") as f:
            head = f.read(11)
        if head[:4] != b"\x7fELF" or head[8:11] != b"AI\x02":
            new.unlink(missing_ok=True)
            return
        q = shlex.quote
        script = self.folder / "install-linux.sh"
        log = self.folder / "install-linux.log"
        # The new file takes the old one's name and place (a rename: the running one keeps its own copy until it
        # quits). Then the new version starts, without the old one's PyInstaller and AppImage variables.
        script.write_text(f"""#!/bin/sh
IMG={q(str(image))}
NEW={q(str(new))}
i=0; while kill -0 {os.getpid()} 2>/dev/null && [ $i -lt 60 ]; do sleep 0.5; i=$((i+1)); done
chmod +x "$NEW"
if cp -f "$NEW" "$IMG.new" && mv -f "$IMG.new" "$IMG"; then echo "updated to {m.group(1)}"; else echo "update failed"; rm -f "$IMG.new"; fi
rm -f "$NEW"
exec env -u LD_LIBRARY_PATH -u LD_LIBRARY_PATH_ORIG -u APPIMAGE -u APPDIR -u ARGV0 -u OWD setsid "$IMG" --updated{' --open' if reopen else ''}
""")
        script.chmod(0o755)
        with open(log, "w") as out:
            subprocess.Popen(["/bin/sh", str(script)], stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                             start_new_session=True, close_fds=True, env=_clean_env())


def _clean_env():
    """The original environment for the install script (PyInstaller changes LD_LIBRARY_PATH for itself)."""
    env = dict(os.environ)
    orig = env.pop("LD_LIBRARY_PATH_ORIG", None)
    if orig is None:
        env.pop("LD_LIBRARY_PATH", None)
    else:
        env["LD_LIBRARY_PATH"] = orig
    return env
