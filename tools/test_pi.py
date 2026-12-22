"""Tests for the Raspberry Pi: pi/install.sh, pi/update.sh and pi/kiosk.sh on a pretend Pi.

    python3 tools/test_pi.py

The real scripts run in a temporary folder (FEESTDISPLAY_ROOT) with a git "GitHub" next to it. Only what a Pi has and
this computer hasn't is pretended: root, systemctl, the user's home, chown and Chromium. Nothing is installed here.
"""
import http.server
import json
import os
import pathlib
import shutil
import subprocess
import tempfile
import threading
import time

REPO = pathlib.Path(__file__).resolve().parents[1]
tmp = pathlib.Path(tempfile.mkdtemp(prefix="feestpi-")).resolve()
ROOT, HOME, SRC, HUBGIT = tmp / "root", tmp / "home", tmp / "home/FeestDisplay", tmp / "github"
UNITS, CONF = ROOT / "etc/systemd/system", ROOT / "etc/feestdisplay-pi.conf"
UPD, DATA = ROOT / "usr/local/sbin/feestdisplay-update", ROOT / "var/lib/feestdisplay"
DESKTOP = HOME / ".config/autostart/feestdisplay.desktop"

stubs = {
    "id": 'case "$1" in -u) echo 0 ;; *) /usr/bin/id "$@" ;; esac',
    "systemctl": f'echo "$@" >> "{tmp}/systemctl.log"',
    "getent": f'[ "$2" = feest ] && echo "feest:x:1000:1000::{HOME}:/bin/bash"',
    "chown": ":", "stat": "echo 1000:1000", "raspi-config": ":", "hostname": "echo 192.168.1.9", "xset": ":", "curl": ":",
    "chromium-browser": f'echo "${{@: -1}}" >> "{tmp}/browser.log"; echo "$@" > "{tmp}/flags.log"; exec sleep 30',
    "wlr-randr": f'[ $# = 0 ] && printf "HDMI-A-1 \\"tv\\"\\n  Modes:\\n    1920x1080 px\\n" || echo "$@" >> "{tmp}/mode.log"',
}
env = {**os.environ, "PATH": f"{tmp}/bin:{os.environ['PATH']}", "FEESTDISPLAY_ROOT": str(ROOT), "SUDO_USER": "feest",
       "FEESTDISPLAY_REPO": str(HUBGIT), "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t",
       "GIT_COMMITTER_EMAIL": "t@t"}


def run(*cmd, cwd=None, ok=True, **extra):
    r = subprocess.run([str(c) for c in cmd], cwd=cwd, env={**env, **extra}, text=True, capture_output=True)
    assert (r.returncode == 0) == ok, (cmd, r.returncode, r.stdout[-1500:], r.stderr[-1500:])
    return r.stdout + r.stderr


def release(ver):
    """A new release on the pretend GitHub."""
    (HUBGIT / "hub/whats_new.json").write_text(json.dumps({"version": ver}))
    run("git", "add", "-A", cwd=HUBGIT)
    run("git", "commit", "-qm", ver, cwd=HUBGIT)
    run("git", "tag", f"v{ver}", cwd=HUBGIT)


def on_pi():
    return json.loads((ROOT / "opt/feestdisplay/hub/whats_new.json").read_text())["version"]


def conf():
    return dict(line.split("=", 1) for line in CONF.read_text().splitlines() if "=" in line and line[0] != "#")


def install(*a, **k):
    return run("bash", SRC / "pi/install.sh", *a, **k)


def update(*a, **k):   # as systemd starts it: no SUDO_USER, no HOME
    e = {k2: v for k2, v in env.items() if k2 not in ("SUDO_USER", "HOME")}
    r = subprocess.run(["bash", str(UPD), *a], env=e, text=True, capture_output=True)
    assert (r.returncode == 0) == k.get("ok", True), (r.stdout[-1500:], r.stderr[-1500:])
    return r.stdout + r.stderr


def state():
    return json.loads((DATA / "update-status.json").read_text())["state"]


try:
    (tmp / "bin").mkdir()
    for n, body in stubs.items():
        (tmp / "bin" / n).write_text(f"#!/usr/bin/env bash\n{body}\n")
        (tmp / "bin" / n).chmod(0o755)
    for d in (UNITS, HOME, HUBGIT / "web", HUBGIT / "hub", HUBGIT / "desktop"):
        d.mkdir(parents=True)
    shutil.copytree(REPO / "pi", HUBGIT / "pi")
    (HUBGIT / "web/index.html").write_text("scherm")
    (HUBGIT / "hub/feestdisplay_hub.py").write_text("")
    shutil.copy(REPO / "desktop/sp_find.py", HUBGIT / "desktop")
    run("git", "init", "-q", "-b", "main", cwd=HUBGIT)
    release("9.0.0")
    run("git", "clone", "-q", HUBGIT, SRC)

    # no browser yet (newer Raspberry Pi OS): it is installed first, and without internet nothing is half done
    real, apt = tmp / "bin/chromium-browser", tmp / "bin/apt-get"
    away = real.rename(tmp / "chromium-weg")
    if not shutil.which("chromium", path=env["PATH"]):
        apt.write_text("#!/usr/bin/env bash\nexit 1\n")
        apt.chmod(0o755)
        assert "Is er internet?" in install(ok=False) and not (ROOT / "opt/feestdisplay").exists()
        apt.write_text(f'#!/usr/bin/env bash\n[ "$1" = install ] && cp "{away}" "{real}"; exit 0\n')
        install()
        assert real.exists()
        apt.unlink()
        install("--uninstall")
    away.rename(real)
    print("ok  zonder browser")

    # a plain installation: screen + Hub, and an updater that the dashboard can start
    install()
    assert conf()["HUB"] == "1" and conf()["SCREEN"] == "1" and conf()["RUN_USER"] == "feest"
    assert (UNITS / "feestdisplay-update.timer").exists() and f"PathExists={DATA}/update-now" in (UNITS / "feestdisplay-update.path").read_text()
    assert "kind=pi&name=Raspberry%%20Pi" in DESKTOP.read_text()
    print("ok  installeren")

    # nothing new; then a new release, asked from the dashboard
    update()
    assert state() == "uptodate"
    release("9.1.0")
    (DATA / "update-now").write_text("1")
    (tmp / "systemctl.log").unlink()
    update()
    assert on_pi() == "9.1.0" and state() == "installing" and not (DATA / "update-now").exists()
    assert "restart feestdisplay-hub" in (tmp / "systemctl.log").read_text() and conf()["RUN_USER"] == "feest"
    assert run("git", "symbolic-ref", "--short", "HEAD", cwd=SRC).strip() == "main"   # git pull keeps working
    print("ok  bijwerken")

    # own changes in the folder are never thrown away
    release("9.2.0")
    (SRC / "web/index.html").write_text("van mij")
    update("--now", ok=False)
    assert on_pi() == "9.1.0" and state() == "error" and (SRC / "web/index.html").read_text() == "van mij"
    run("git", "checkout", "-q", ".", cwd=SRC)
    print("ok  eigen wijzigingen blijven")

    # only a screen: the choice and the name stay after an update, and not in the middle of a party
    song = {"title": "x"}

    class Hub(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            body = json.dumps({"song": song}).encode()
            self.send_response(200)
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Hub)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    install("--hub", f"127.0.0.1:{srv.server_port}", "--name", "Keuken & bar")
    assert not (UNITS / "feestdisplay-hub.service").exists() and not (UNITS / "feestdisplay-update.path").exists()
    before = DESKTOP.read_text()
    release("9.3.0")
    assert "Er speelt muziek" in update() and on_pi() == "9.1.0"
    song = None
    update()
    assert on_pi() == "9.3.0" and DESKTOP.read_text() == before and conf()["HUB"] == "0"
    print("ok  alleen een scherm")

    # a Pi of before the choices were kept: they are read from what stands there
    CONF.unlink()
    install()
    assert DESKTOP.read_text() == before and conf()["HUB"] == "0" and "Keuken" in conf()["NAME"]
    install("--reset")
    assert conf()["HUB"] == "1" and conf()["HUB_URL"] == "''" and (UNITS / "feestdisplay-hub.service").exists()
    print("ok  een oudere Pi")

    # the screen: open again after an update, stay closed when you close it yourself
    log = tmp / "browser.log"
    opened = lambda: len(log.read_text().splitlines()) if log.exists() else 0  # noqa: E731

    def until(what):
        end = time.time() + 8
        while not what() and time.time() < end:
            time.sleep(.05)
        assert what()
    (tmp / "meminfo").write_text("MemTotal:         926000 kB\n")   # a Pi 3
    prefs = HOME / ".config/feestdisplay-browser/Default/Preferences"
    prefs.parent.mkdir(parents=True)
    prefs.write_text('{"translate": {"x": 1}, "van_mij": 2}')
    kiosk = subprocess.Popen([ROOT / "opt/feestdisplay/pi/kiosk.sh", "http://x/?a=Keuken%%20bar"], env={**env, "HOME": str(HOME), "FEESTDISPLAY_MEMINFO": str(tmp / "meminfo")})
    until(lambda: opened() == 1)
    assert "--autoplay-policy=no-user-gesture-required --enable-low-end-device-mode --disable-rgba-4444-textures" in (tmp / "flags.log").read_text()
    assert json.loads(prefs.read_text()) == {"translate": {"x": 1, "enabled": False}, "van_mij": 2}
    assert (tmp / "mode.log").read_text() == "--output HDMI-A-1 --mode 1280x720\n"
    time.sleep(1)
    release("9.4.0")
    assert "opent vanzelf opnieuw" in update("--now")
    until(lambda: opened() == 2)
    assert kiosk.poll() is None and set(log.read_text().split()) == {"http://x/?a=Keuken%20bar&lite=1"}
    subprocess.run(["pkill", "-TERM", "-P", str(kiosk.pid)])
    assert kiosk.wait(8) == 0 and opened() == 2
    print("ok  scherm opnieuw openen")

    # a folder without git (zip, USB stick) becomes a git copy
    shutil.rmtree(SRC / ".git")
    install()
    release("9.5.0")
    update("--now")
    assert on_pi() == "9.5.0"
    print("ok  zonder git")

    install("--no-auto-update")
    assert not UPD.exists() and not (UNITS / "feestdisplay-update.timer").exists()
    install("--uninstall")
    assert not list(UNITS.iterdir()) and not CONF.exists() and not DESKTOP.exists() and DATA.exists()
    # next to a Hub of server/install.sh: that one stays, with its own updater
    (UNITS / "feestdisplay-hub.service").write_text("--setup-pin")
    UPD.write_text("exec server/install.sh")
    install("--no-hub")
    assert (UNITS / "feestdisplay-hub.service").read_text() == "--setup-pin" and UPD.read_text() == "exec server/install.sh"
    print("ok  verwijderen, en naast een server-Hub")
finally:
    shutil.rmtree(tmp, ignore_errors=True)
