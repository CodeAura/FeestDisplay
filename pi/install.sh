#!/usr/bin/env bash
# FeestDisplay on a Raspberry Pi (Raspberry Pi OS Bookworm or newer, with desktop).
#
#   sudo ./pi/install.sh                     # screen + hub on this Pi
#   sudo ./pi/install.sh --no-hub            # only a screen (the hub runs on another Pi or PC)
#   sudo ./pi/install.sh --hub 192.168.1.20  # a screen that uses that hub
#   sudo ./pi/install.sh --no-screen         # only the hub (a headless Pi as the "brain" of the party)
#   sudo ./pi/install.sh --name "Keuken"     # this screen's name in the dashboard
#   sudo ./pi/install.sh --no-auto-update    # no updates by itself
#   sudo ./pi/install.sh --reset             # forget the choices of last time: screen + hub again
#   sudo ./pi/install.sh --uninstall
#
# Run again without options it keeps the choices of last time.
#
# What it does: copies web/ and hub/ to /opt/feestdisplay, adds two small services (feestdisplay-web on
# 127.0.0.1:8769, feestdisplay-hub on :8770) and opens Chromium full screen after login. Only Python 3 and
# Chromium are needed; what is missing is installed (newer images of Raspberry Pi OS come without a browser). Every night at about 04:30 the timer feestdisplay-update looks for
# a newer release and installs it when no music plays (pi/update.sh). By hand: sudo feestdisplay-update
set -euo pipefail

# Until 4.6 the app was called SpotiParty: a Pi installed then keeps its folders and services under that name.
ROOT="${FEESTDISPLAY_ROOT:-}"   # only for tools/test_pi.py: a pretend Pi in a folder
APPID=feestdisplay
[ -d "$ROOT/opt/spotiparty" ] && APPID=spotiparty

DEST=$ROOT/opt/${APPID}
DATA=$ROOT/var/lib/${APPID}
UNITS=$ROOT/etc/systemd/system
CONF=$ROOT/etc/${APPID}-pi.conf
UPD=$ROOT/usr/local/sbin/${APPID}-update
SRC="$(cd "$(dirname "$0")/.." && pwd)"

# ---------- the choices of last time ----------
HUB=1 SCREEN=1 HUB_URL="" NAME="Raspberry Pi" AUTOUPDATE=1 UNINSTALL=0
unquote() { python3 -c 'import sys,urllib.parse;print(urllib.parse.unquote(sys.argv[1]))' "$1"; }
own_hub() { grep -qs -- "--setup-remote" "$UNITS/${APPID}-hub.service"; }   # this script's Hub, not server/install.sh's
if [ -r "$CONF" ]; then
  HERE="$SRC"; . "$CONF"; SRC="$HERE"
elif [ -f "$UNITS/${APPID}-web.service" ] || own_hub; then
  # Installed before the choices were kept (5.9.4 and older): read them from what stands there.
  [ -f "$UNITS/${APPID}-web.service" ] || SCREEN=0
  own_hub || HUB=0
  OLD_USER="$(cat "$UNITS/${APPID}"-{web,hub}.service 2>/dev/null | sed -n 's/^User=//p' | sed -n 1p || true)"
  OLD_HOME="$(getent passwd "$OLD_USER" | cut -d: -f6 || true)"
  OLD_URL="$(sed -n 's/^Exec=.*"\(http[^"]*\)".*/\1/p' "$OLD_HOME/.config/autostart/${APPID}.desktop" 2>/dev/null | sed 's/%%/%/g' || true)"
  case "$OLD_URL" in *"&name="*) n="${OLD_URL#*&name=}"; NAME="$(unquote "${n%%&*}")" ;; esac
  case "$OLD_URL" in *"&hub="*) n="${OLD_URL#*&hub=}"; HUB_URL="$(unquote "${n%%&*}")" ;; esac
fi
CHOSE=0
role() { [ "$CHOSE" = 1 ] || { HUB=1 SCREEN=1 HUB_URL=""; CHOSE=1; }; }   # a new choice replaces the old one whole
while [ $# -gt 0 ]; do
  case "$1" in
    --no-hub) role; HUB=0 ;;
    --no-screen) role; SCREEN=0 ;;
    --hub) role; HUB_URL="$2"; HUB=0; shift ;;
    --name) NAME="$2"; shift ;;
    --reset) role; NAME="Raspberry Pi" AUTOUPDATE=1 ;;
    --no-auto-update) AUTOUPDATE=0 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help) sed -n '2,/^set -/p' "$0" | sed '$d'; exit 0 ;;
    *) echo "Onbekende optie: $1 (zie --help)" >&2; exit 2 ;;
  esac
  shift
done

[ "$(id -u)" -eq 0 ] || { echo "Start met sudo: sudo $0 $*" >&2; exit 1; }
USER_NAME="${SUDO_USER:-$(logname 2>/dev/null || echo pi)}"
USER_HOME="$(getent passwd "$USER_NAME" | cut -d: -f6)"
AUTOSTART="$USER_HOME/.config/autostart/${APPID}.desktop"

if [ "$UNINSTALL" = 1 ]; then
  for u in web.service hub.service update.timer update.path; do systemctl disable --now ${APPID}-$u 2>/dev/null || true; done
  rm -f "$UNITS/${APPID}"-{web.service,hub.service,update.service,update.timer,update.path} "$AUTOSTART" "$CONF" "$UPD"
  systemctl daemon-reload
  rm -rf "$DEST"
  echo "FeestDisplay is verwijderd. De instellingen van de hub staan nog in /var/lib/${APPID} (verwijder die zelf als je wilt)."
  exit 0
fi

command -v python3 >/dev/null || apt-get install -y python3
[ -f "$SRC/web/index.html" ] && [ -f "$SRC/hub/feestdisplay_hub.py" ] || { echo "Start dit script vanuit de FeestDisplay-map." >&2; exit 1; }

if [ "$SCREEN" = 1 ] && ! command -v chromium-browser >/dev/null && ! command -v chromium >/dev/null; then
  echo "→ Chromium installeren (dat duurt even)"
  apt-get update -q || true
  apt-get install -y chromium || apt-get install -y chromium-browser \
    || { echo "Chromium installeren lukte niet. Is er internet? Draai daarna dit script opnieuw." >&2; exit 1; }
fi

echo "→ Bestanden naar $DEST"
rm -rf "$DEST.new"
mkdir -p "$DEST.new"
cp -R "$SRC/web" "$SRC/hub" "$SRC/pi" "$DEST.new/"
rm -rf "$DEST"
mv "$DEST.new" "$DEST"
chmod +x "$DEST/pi/kiosk.sh"
date +%s > "$DEST/pi/build"   # kiosk.sh sees by this that it must open the new version

if [ "$SCREEN" = 1 ]; then
  echo "→ Dienst ${APPID}-web (127.0.0.1:8769)"
  cat > "$UNITS/${APPID}-web.service" <<EOF
[Unit]
Description=FeestDisplay screen (web app on 127.0.0.1:8769)
After=network.target

[Service]
User=$USER_NAME
ExecStart=/usr/bin/python3 $DEST/web/serve.py --no-browser
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
fi

if [ "$HUB" = 1 ]; then
  echo "→ Dienst ${APPID}-hub (:8770, dashboard)"
  mkdir -p "$DATA"
  chown "$USER_NAME" "$DATA"
  cat > "$UNITS/${APPID}-hub.service" <<EOF
[Unit]
Description=FeestDisplay Hub (admin dashboard on :8770)
After=network-online.target
Wants=network-online.target

[Service]
User=$USER_NAME
ExecStart=/usr/bin/python3 $DEST/hub/feestdisplay_hub.py --data $DATA --web $DEST/web --setup-remote
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
fi

# No longer chosen: that service goes (the Hub's settings stay in $DATA).
if [ "$SCREEN" = 0 ] && [ -f "$UNITS/${APPID}-web.service" ]; then
  systemctl disable --now ${APPID}-web; rm -f "$UNITS/${APPID}-web.service" "$AUTOSTART"
fi
if [ "$HUB" = 0 ] && own_hub; then
  systemctl disable --now ${APPID}-hub; rm -f "$UNITS/${APPID}-hub.service"
  systemctl disable --now ${APPID}-update.path 2>/dev/null || true; rm -f "$UNITS/${APPID}-update.path"
fi
systemctl daemon-reload
# restart, not enable --now: a service that already runs has to load the new version.
if [ "$SCREEN" = 1 ]; then systemctl enable ${APPID}-web; systemctl restart ${APPID}-web; fi
if [ "$HUB" = 1 ]; then systemctl enable ${APPID}-hub; systemctl restart ${APPID}-hub; fi

# ---------- keep the choices, and update by itself ----------
{ echo "# FeestDisplay on this Pi: the choices of pi/install.sh, used when it runs again and by ${APPID}-update."
  for v in SRC HUB SCREEN HUB_URL NAME AUTOUPDATE; do printf '%s=%q\n' "$v" "${!v}"; done
  printf 'RUN_USER=%q\n' "$USER_NAME"; } > "$CONF"
chmod 644 "$CONF"

g() { HOME="${HOME:-/root}" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="$SRC" git -C "$SRC" "$@"; }
# A folder from a zip or USB stick has no git: make it a git copy of the release it holds, so updates can come in.
gitify() {
  [ ! -e "$SRC/.git" ] || return 0
  local ver owner
  ver="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "$SRC/hub/whats_new.json")"
  owner="$(stat -c %u:%g "$SRC")"
  if g init -q && g remote add origin "${FEESTDISPLAY_REPO:-https://github.com/CodeAura/FeestDisplay.git}" \
    && g fetch -q --tags origin && g -c advice.detachedHead=false checkout -q -f "v$ver"; then chown -R "$owner" "$SRC"
  else rm -rf "$SRC/.git"; return 1; fi
}
if [ -f "$UPD" ] && grep -q "server/install.sh" "$UPD"; then
  echo "→ Updates: die regelt de server-Hub op deze Pi al (server/install.sh)."
elif [ "$AUTOUPDATE" = 0 ]; then
  for u in timer path; do systemctl disable --now ${APPID}-update.$u 2>/dev/null || true; done
  rm -f "$UPD" "$UNITS/${APPID}"-update.{service,timer,path}
  systemctl daemon-reload
else
  command -v git >/dev/null || apt-get install -y git || true
  if command -v git >/dev/null && gitify; then
    # The repository moved from CodeAura/SpotiParty to CodeAura/FeestDisplay.
    if g remote get-url origin 2>/dev/null | grep -q "CodeAura/SpotiParty"; then g remote set-url origin https://github.com/CodeAura/FeestDisplay.git; fi
    echo "→ Automatische updates (elke nacht rond 04:30)"
    mkdir -p "$(dirname "$UPD")"
    rm -f "$UPD"; cp "$SRC/pi/update.sh" "$UPD"; chmod 755 "$UPD"
    cat > "$UNITS/${APPID}-update.service" <<EOF
[Unit]
Description=FeestDisplay: update to the newest release
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=$UPD
EOF
    cat > "$UNITS/${APPID}-update.timer" <<EOF
[Unit]
Description=FeestDisplay: look for a new release every night

[Timer]
OnCalendar=*-*-* 04:30
RandomizedDelaySec=30min
Persistent=true

[Install]
WantedBy=timers.target
EOF
    if [ "$HUB" = 1 ]; then   # "Bijwerken" in the dashboard: the Hub drops this file, systemd starts the updater
      cat > "$UNITS/${APPID}-update.path" <<EOF
[Unit]
Description=FeestDisplay: update when the dashboard asks

[Path]
PathExists=$DATA/update-now
Unit=${APPID}-update.service

[Install]
WantedBy=paths.target
EOF
    fi
    systemctl daemon-reload
    systemctl enable --now ${APPID}-update.timer
    if [ "$HUB" = 1 ]; then systemctl enable --now ${APPID}-update.path; fi
  else
    echo "→ Nog geen automatische updates (geen internet of git?). Probeer het later opnieuw: sudo $SRC/pi/install.sh" >&2
  fi
fi

if [ "$SCREEN" = 1 ]; then
  echo "→ Chromium-kiosk na het inloggen"
  QUERY="kiosk=1&kind=pi&name=$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$NAME")"
  [ -n "$HUB_URL" ] && QUERY="$QUERY&hub=$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1],safe=""))' "$HUB_URL")"
  mkdir -p "$(dirname "$AUTOSTART")"
  cat > "$AUTOSTART" <<EOF
[Desktop Entry]
Type=Application
Name=FeestDisplay
Exec=$DEST/pi/kiosk.sh "http://127.0.0.1:8769/index.html?${QUERY//%/%%}"
X-GNOME-Autostart-enabled=true
EOF
  chown -R "$USER_NAME" "$USER_HOME/.config/autostart"
  # Never blank the screen (raspi-config: 1 = blanking off).
  command -v raspi-config >/dev/null && raspi-config nonint do_blanking 1 || true
fi

echo
echo "✅ FeestDisplay staat erop."
if [ "$HUB" = 1 ]; then
  sleep 2
  IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
  PIN="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["pin"])' "$DATA/hub.json" 2>/dev/null || echo '?')"
  if [ -n "$PIN" ] && [ "$PIN" != "?" ]; then
    echo "   Dashboard: http://${IP:-<ip-van-de-pi>}:8770   PIN: $PIN"
  else
    echo "   Dashboard: http://${IP:-<ip-van-de-pi>}:8770   (kies daar de eerste keer je PIN)"
  fi
fi
[ -x "$UPD" ] && echo "   Updates: elke nacht vanzelf, of nu: sudo ${APPID}-update"
KIOSK="$(pgrep -f "$DEST/pi/kiosk.sh" || true)"
if [ "$SCREEN" = 1 ] && [ -n "$KIOSK" ]; then
  for k in $KIOSK; do pkill -TERM -P "$k" || true; done   # closes Chromium; kiosk.sh opens it again with the new version
  echo "   Het scherm opent vanzelf opnieuw. Andere naam of Hub gekozen? Herstart dan de Pi (sudo reboot)."
elif [ "$SCREEN" = 1 ]; then
  echo "   Herstart de Pi (sudo reboot): daarna opent FeestDisplay vanzelf. Toets S voor de instellingen."
fi
