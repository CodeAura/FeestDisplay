#!/usr/bin/env bash
# Opens the FeestDisplay screen full screen on Linux (Fedora, SteamOS, Ubuntu, Arch, ...). Written by linux/install.sh
# to ~/.local/share/feestdisplay/screen.sh and started from the app menu, at login (--autostart) or from Steam.
#
# The screen itself comes from the Hub (http://<hub>:8770/scherm/), so it is always as new as the Hub.
# Settings: ~/.config/feestdisplay/screen.conf (HUB=192.168.1.20:8770, NAME=Woonkamer). No HUB: it looks for one.
set -uo pipefail

# The folder this script was installed in: feestdisplay, or spotiparty for a screen from before the new name.
APPID="$(basename "$(cd "$(dirname "$0")" && pwd)")"
[ "$APPID" = spotiparty ] || APPID=feestdisplay
CONF="${XDG_CONFIG_HOME:-$HOME/.config}/${APPID}/screen.conf"
HUB="" NAME="$(hostname 2>/dev/null || echo Linux)"
# shellcheck source=/dev/null
[ -f "$CONF" ] && . "$CONF"

say() { echo "FeestDisplay: $*" >&2; command -v notify-send >/dev/null && notify-send -i ${APPID} FeestDisplay "$*" 2>/dev/null || true; }

answers() { python3 - "$1" <<'PY' 2>/dev/null
import sys, urllib.request
try:
    urllib.request.urlopen(f"http://{sys.argv[1]}/api/ping", timeout=2).read()
except Exception:
    sys.exit(1)
PY
}

# The Hub answers a UDP broadcast on port 8771 with "SPOTIPARTY_HUB <port> <name>".
discover() { python3 - <<'PY' 2>/dev/null
import socket, time
s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
s.settimeout(0.5)
end = time.time() + 3
while time.time() < end:
    try:
        s.sendto(b"SPOTIPARTY_HUB?", ("255.255.255.255", 8771))
        data, addr = s.recvfrom(256)
        parts = data.decode().split(" ", 2)
        if parts[0] == "SPOTIPARTY_HUB":
            print(f"{addr[0]}:{parts[1]}")
            break
    except OSError:
        pass
PY
}

# Find the Hub: the saved address, else a search on the network (for up to a minute: the Wi-Fi may still connect).
FOUND=""
for _ in $(seq 1 20); do
  if [ -n "$HUB" ] && answers "$HUB"; then FOUND="$HUB"; break; fi
  d="$(discover)"
  if [ -n "$d" ]; then FOUND="$d"; break; fi
  sleep 2
done
if [ -z "$FOUND" ]; then
  say "Geen Hub gevonden${HUB:+ op $HUB}. Staat FeestDisplay aan op je Hub? Of zet het adres vast: ~/.local/share/${APPID}/install.sh --hub <ip>"
  [ -z "$HUB" ] && exit 1
  FOUND="$HUB"   # open it anyway: the screen keeps trying and shows why
fi
NAME_Q="$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$NAME")"
URL="http://$FOUND/scherm/?kiosk=1&kind=web&name=$NAME_Q&hub=$FOUND"

# No screen saver or sleep while the screen is open (logind; KDE and GNOME honour it).
INHIBIT=()
command -v systemd-inhibit >/dev/null && INHIBIT=(systemd-inhibit --what=idle:sleep --who=FeestDisplay --why="Feestscherm" --mode=block)
if [ -n "${DISPLAY:-}" ] && command -v xset >/dev/null; then xset s off -dpms s noblank 2>/dev/null || true; fi

DATA="${XDG_DATA_HOME:-$HOME/.local/share}/${APPID}"
CHROME_FLAGS=(--kiosk --noerrdialogs --disable-infobars --no-first-run --disable-session-crashed-bubble
  --check-for-update-interval=31536000 --password-store=basic --autoplay-policy=no-user-gesture-required)

# Firefox's own profile: no welcome tab, no "make me your default browser".
firefox_prefs() {
  cat > "$1/user.js" <<'JS'
user_pref("browser.aboutwelcome.enabled", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("startup.homepage_welcome_url", "");
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("datareporting.policy.dataSubmissionPolicyBypassNotification", true);
user_pref("browser.sessionstore.resume_from_crash", false);
JS
}

# A Chromium-like browser first (installed, then Flatpak), then Firefox. Each with a profile of its own, so the
# screen keeps its settings and never opens as a tab in your normal browser window.
for b in chromium chromium-browser google-chrome-stable google-chrome brave-browser microsoft-edge-stable; do
  if command -v "$b" >/dev/null; then
    exec ${INHIBIT[@]+"${INHIBIT[@]}"} "$b" "${CHROME_FLAGS[@]}" --user-data-dir="$DATA/browser" "$URL"
  fi
done
if command -v flatpak >/dev/null; then
  for app in org.chromium.Chromium com.google.Chrome com.brave.Browser com.microsoft.Edge io.github.ungoogled_software.ungoogled_chromium; do
    if flatpak info "$app" >/dev/null 2>&1; then
      # The profile in the app's own folder: a Flatpak browser may not write elsewhere in your home.
      exec ${INHIBIT[@]+"${INHIBIT[@]}"} flatpak run "$app" "${CHROME_FLAGS[@]}" --user-data-dir="$HOME/.var/app/$app/${APPID}" "$URL"
    fi
  done
fi
if command -v firefox >/dev/null; then
  mkdir -p "$DATA/firefox"
  firefox_prefs "$DATA/firefox"
  exec ${INHIBIT[@]+"${INHIBIT[@]}"} firefox --kiosk --new-instance --profile "$DATA/firefox" "$URL"
fi
if command -v flatpak >/dev/null && flatpak info org.mozilla.firefox >/dev/null 2>&1; then
  mkdir -p "$HOME/.var/app/org.mozilla.firefox/${APPID}"
  firefox_prefs "$HOME/.var/app/org.mozilla.firefox/${APPID}"
  exec ${INHIBIT[@]+"${INHIBIT[@]}"} flatpak run org.mozilla.firefox --kiosk --new-instance --profile "$HOME/.var/app/org.mozilla.firefox/${APPID}" "$URL"
fi
say "Geen browser gevonden. Installeer Chromium: op Fedora 'sudo dnf install chromium', op SteamOS via Discover (of: flatpak install flathub org.chromium.Chromium)."
exit 1
