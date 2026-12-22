#!/usr/bin/env bash
# Opens FeestDisplay full screen in Chromium once the local web server answers. Started after login
# (~/.config/autostart/feestdisplay.desktop, written by install.sh). Argument: the address to open.
URL="${1:-http://127.0.0.1:8769/index.html?kiosk=1&kind=pi}"
URL="${URL//%%/%}"   # a .desktop file writes % as %%, and not every desktop turns that back
# A Pi 3 or older (1 GB, no OpenGL ES 3): the light mode from the start (the dashboard can still switch it off), 720p,
# since in Full HD the graphics memory runs full and the screen stays white, and a Chromium that takes less memory
# (in full colour: its 16-bit textures turn the soft background into blotches).
SMALL=()
MEM="$(awk '/^MemTotal/{print $2}' "${FEESTDISPLAY_MEMINFO:-/proc/meminfo}" 2>/dev/null || true)"
if [ "${MEM:-9999999}" -lt 1500000 ]; then
  case "$URL" in *"lite="*) ;; *\?*) URL="$URL&lite=1" ;; esac
  SMALL=(--enable-low-end-device-mode --disable-rgba-4444-textures --renderer-process-limit=1 --disable-extensions --disable-gpu-rasterization)
  if command -v wlr-randr >/dev/null; then
    for out in $(wlr-randr 2>/dev/null | sed -n 's/^\([A-Za-z][^ ]*\) .*/\1/p'); do wlr-randr --output "$out" --mode 1280x720 2>/dev/null || true; done
  fi
fi

for _ in $(seq 1 60); do
  curl -fsS -o /dev/null http://127.0.0.1:8769/index.html 2>/dev/null && break
  sleep 1
done

# No screen saver on X11 (Wayland: raspi-config's blanking setting, done by install.sh).
if [ -n "${DISPLAY:-}" ] && command -v xset >/dev/null; then
  xset s off -dpms s noblank 2>/dev/null || true
fi

BROWSER="$(command -v chromium-browser || command -v chromium || true)"
[ -n "$BROWSER" ] || { echo "Chromium niet gevonden: sudo apt install chromium" >&2; exit 1; }

# A profile of its own, so the Spotify login and settings survive a reboot and stay apart from normal browsing.
# Its bar "Translate this page?" is switched off in that profile; the page asking for it is not enough.
PROFILE="$HOME/.config/feestdisplay-browser"
python3 - "$PROFILE/Default/Preferences" <<'PY' || true
import json, pathlib, sys
f = pathlib.Path(sys.argv[1])
try:
    d = json.loads(f.read_text("utf-8"))
except (OSError, ValueError):
    d = {}
if d.get("translate", {}).get("enabled") is not False:
    d.setdefault("translate", {})["enabled"] = False
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(d), "utf-8")
PY
# --autoplay-policy: the screen's sounds (a notice, a bingo) play without a click on the screen first.
# After an update install.sh closes the browser: then open again, with the new files. Closed by yourself: stay closed.
BUILD="$(dirname "$0")/build"
WAS="$(cat "$BUILD" 2>/dev/null || true)"
"$BROWSER" --kiosk --noerrdialogs --disable-infobars --no-first-run --disable-session-crashed-bubble \
  --check-for-update-interval=31536000 --password-store=basic --autoplay-policy=no-user-gesture-required ${SMALL[@]+"${SMALL[@]}"} \
  --user-data-dir="$PROFILE" "$URL" || true
[ "$(cat "$BUILD" 2>/dev/null || true)" = "$WAS" ] || exec "$0" "$@"
