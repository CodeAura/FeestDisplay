#!/usr/bin/env bash
# Opens FeestDisplay full screen in Chromium once the local web server answers. Started after login
# (~/.config/autostart/feestdisplay.desktop, written by install.sh). Argument: the address to open.
URL="${1:-http://127.0.0.1:8769/index.html?kiosk=1&kind=pi}"
URL="${URL//%%/%}"   # a .desktop file writes % as %%, and not every desktop turns that back
# A Pi 3 or older (1 GB, no OpenGL ES 3): the light mode from the start. The dashboard can still switch it off.
MEM="$(awk '/^MemTotal/{print $2}' "${FEESTDISPLAY_MEMINFO:-/proc/meminfo}" 2>/dev/null || true)"
if [ "${MEM:-9999999}" -lt 1500000 ]; then case "$URL" in *"lite="*) ;; *\?*) URL="$URL&lite=1" ;; esac; fi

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
# After an update install.sh closes the browser: then open again, with the new files. Closed by yourself: stay closed.
BUILD="$(dirname "$0")/build"
WAS="$(cat "$BUILD" 2>/dev/null || true)"
"$BROWSER" --kiosk --noerrdialogs --disable-infobars --no-first-run --disable-session-crashed-bubble \
  --check-for-update-interval=31536000 --password-store=basic \
  --user-data-dir="$HOME/.config/feestdisplay-browser" "$URL" || true
[ "$(cat "$BUILD" 2>/dev/null || true)" = "$WAS" ] || exec "$0" "$@"
