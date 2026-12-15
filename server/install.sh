#!/usr/bin/env bash
# The FeestDisplay Hub on a Linux server (Debian, Ubuntu, Fedora, Arch, ... anything with systemd and Python 3.8+).
# No screen and no desktop needed: the dashboard, the guest page and the screen itself come from this server.
#
#   sudo ./server/install.sh                  # install or update (your settings stay)
#   sudo ./server/install.sh --port 8770      # another port for the dashboard (default 8770)
#   sudo ./server/install.sh --firewall       # also open the ports in ufw or firewalld
#   sudo ./server/install.sh --no-auto-update # no nightly update to the newest release
#   sudo ./server/install.sh --uninstall
#
# What it does: copies hub/ and web/ to /opt/feestdisplay, makes a system user "feestdisplay" without a login, and
# adds the service feestdisplay-hub. Settings (PIN, Spotify login, Jam link) are kept in /var/lib/feestdisplay.
# Updates: every night at about 04:30 the timer feestdisplay-update checks GitHub for a newer release (a v* tag) and,
# if there is one and no music plays, installs it with this script. By hand: sudo feestdisplay-update
set -euo pipefail

# Until 4.6 the app was called SpotiParty. A server installed then keeps its folders, user and services under that
# name (nothing to move, your own scripts keep working); a new one gets feestdisplay.
APPID=feestdisplay
[ -e /etc/systemd/system/spotiparty-hub.service ] && APPID=spotiparty

DEST=/opt/${APPID}
DATA=/var/lib/${APPID}
SVC=/etc/systemd/system/${APPID}-hub.service
UPD=/usr/local/sbin/${APPID}-update
UPD_SVC=/etc/systemd/system/${APPID}-update.service
UPD_TIMER=/etc/systemd/system/${APPID}-update.timer
UPD_PATH=/etc/systemd/system/${APPID}-update.path   # "Nu bijwerken" in the dashboard
SRC="$(cd "$(dirname "$0")/.." && pwd)"
PORT=8770 FIREWALL=0 UNINSTALL=0 AUTOUPDATE=1
while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="$2"; shift ;;
    --firewall) FIREWALL=1 ;;
    --uninstall) UNINSTALL=1 ;;
    --no-auto-update) AUTOUPDATE=0 ;;
    -h|--help) sed -n '2,14p' "$0"; exit 0 ;;
    *) echo "Onbekende optie: $1 (zie --help)" >&2; exit 2 ;;
  esac
  shift
done

[ "$(id -u)" -eq 0 ] || { echo "Start met sudo: sudo $0 $*" >&2; exit 1; }
command -v systemctl >/dev/null || { echo "Dit script heeft systemd nodig. Gebruik anders Docker: zie server/README.md." >&2; exit 1; }
case "$PORT" in ''|*[!0-9]*) echo "--port moet een getal zijn." >&2; exit 2 ;; esac

if [ "$UNINSTALL" = 1 ]; then
  systemctl disable --now ${APPID}-hub ${APPID}-update.timer ${APPID}-update.path 2>/dev/null || true
  rm -f "$SVC" "$UPD" "$UPD_SVC" "$UPD_TIMER" "$UPD_PATH"
  systemctl daemon-reload
  rm -rf "$DEST"
  echo "De FeestDisplay Hub is verwijderd. De instellingen staan nog in $DATA (verwijder die zelf als je wilt)."
  exit 0
fi

PY="$(command -v python3 || true)"
if [ -z "$PY" ]; then
  echo "→ Python 3 installeren"
  if command -v apt-get >/dev/null; then apt-get update -qq && apt-get install -y -qq python3 ca-certificates
  elif command -v dnf >/dev/null; then dnf install -y -q python3
  elif command -v pacman >/dev/null; then pacman -S --noconfirm --needed python
  elif command -v zypper >/dev/null; then zypper -q install -y python3
  elif command -v apk >/dev/null; then apk add -q python3
  else echo "Installeer eerst Python 3.8 of nieuwer." >&2; exit 1; fi
  PY="$(command -v python3)"
fi
"$PY" -c 'import sys; sys.exit(sys.version_info < (3, 8))' || { echo "Python 3.8 of nieuwer is nodig ($("$PY" -V))." >&2; exit 1; }
[ -f "$SRC/web/index.html" ] && [ -f "$SRC/hub/feestdisplay_hub.py" ] || { echo "Start dit script vanuit de FeestDisplay-map." >&2; exit 1; }

echo "→ Gebruiker ${APPID}"
if ! id ${APPID} >/dev/null 2>&1; then
  NOLOGIN="$(command -v nologin || echo /bin/false)"
  useradd --system --home-dir "$DATA" --no-create-home --shell "$NOLOGIN" ${APPID}
fi
mkdir -p "$DATA"
chown ${APPID}: "$DATA"
chmod 750 "$DATA"

echo "→ Bestanden naar $DEST"
rm -rf "$DEST.new"
mkdir -p "$DEST.new"
cp -R "$SRC/hub" "$SRC/web" "$DEST.new/"
find "$DEST.new" -name __pycache__ -prune -exec rm -rf {} +
rm -rf "$DEST"
mv "$DEST.new" "$DEST"
chmod -R a+rX "$DEST"

echo "→ Dienst ${APPID}-hub (:$PORT)"
cat > "$SVC" <<EOF
[Unit]
Description=FeestDisplay Hub (dashboard, guest page and screen on :$PORT)
After=network-online.target
Wants=network-online.target

[Service]
User=${APPID}
Group=${APPID}
ExecStart=$PY $DEST/hub/feestdisplay_hub.py --data $DATA --web $DEST/web --port $PORT --setup-pin
Restart=always
RestartSec=3
Environment=PYTHONUNBUFFERED=1
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ReadWritePaths=$DATA
ProtectKernelTunables=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable ${APPID}-hub >/dev/null
systemctl restart ${APPID}-hub

# ---------- back to git (3.20.3) ----------
# In 3.20.1 and 3.20.2 the updater downloaded spotiparty-hub.tar.gz instead of using git. A folder updated or
# installed that way becomes a git copy of the release it holds again, so the git updater below can take over.
# Only when the folder has no git, or git still sits on an older release tag: a checkout of your own stays as it is.
gitify() {
  local ver at owner
  ver="$("$PY" -c 'import json,sys; print(json.load(open(sys.argv[1])).get("version",""))' "$SRC/hub/whats_new.json" 2>/dev/null || true)"
  [ -n "$ver" ] || return 0
  g() { HOME="${HOME:-/root}" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="$SRC" git -C "$SRC" "$@"; }
  if [ -d "$SRC/.git" ]; then
    at="$(g describe --tags --exact-match HEAD 2>/dev/null || true)"
    { [ -n "$at" ] && [ "$at" != "v$ver" ]; } || return 0
  fi
  echo "→ Updates weer via git: $SRC wordt een git-kopie van v$ver"
  if ! command -v git >/dev/null; then
    if command -v apt-get >/dev/null; then apt-get update -qq && apt-get install -y -qq git
    elif command -v dnf >/dev/null; then dnf install -y -q git
    elif command -v pacman >/dev/null; then pacman -S --noconfirm --needed git
    elif command -v zypper >/dev/null; then zypper -q install -y git
    elif command -v apk >/dev/null; then apk add -q git
    else return 1; fi
  fi
  owner="$(stat -c %u:%g "$SRC")"
  g init -q
  g remote get-url origin >/dev/null 2>&1 || g remote add origin https://github.com/CodeAura/FeestDisplay.git
  g fetch -q --tags --force origin
  g -c advice.detachedHead=false checkout -q -f "v$ver"
  chown -R "$owner" "$SRC"
}
# The repository moved from CodeAura/SpotiParty to CodeAura/FeestDisplay: point an older git copy at the new name.
if git -C "$SRC" remote get-url origin 2>/dev/null | grep -q "CodeAura/SpotiParty"; then
  git -C "$SRC" remote set-url origin https://github.com/CodeAura/FeestDisplay.git
fi
if [ "$AUTOUPDATE" = 1 ]; then
  gitify || echo "→ Kon nog geen git-kopie maken (internet?). Probeer het later opnieuw: sudo $SRC/server/install.sh" >&2
fi

# ---------- automatic updates ----------
if [ "$AUTOUPDATE" = 1 ] && command -v git >/dev/null && git -C "$SRC" rev-parse --git-dir >/dev/null 2>&1; then
  echo "→ Automatische updates (elke nacht rond 04:30)"
  cat > "$UPD" <<EOF
#!/usr/bin/env bash
# Made by FeestDisplay's server/install.sh: updates the Hub to the newest release on GitHub (the highest v* tag).
# Run by the timer feestdisplay-update every night, by "Nu bijwerken" in the dashboard (the Hub drops update-now in
# its data folder and the path unit starts this), or by hand:  sudo feestdisplay-update [--now]
set -euo pipefail
SRC="$SRC"
PORT="$PORT"
DATA="$DATA"
NOW="\${1:-}"
# Asked from the dashboard: that is "now", music or not.
if [ -e "\$DATA/update-now" ]; then rm -f "\$DATA/update-now"; NOW=--now; fi
# What the dashboard shows under Updates (quotes and backslashes out: it is JSON).
status() {
  msg="\$(printf '%s' "\$2" | tr -d '"\\\\' | tr '\n' ' ')"
  printf '{"state": "%s", "msg": "%s", "at": %s}\n' "\$1" "\$msg" "\$(date +%s)" > "\$DATA/update-status.json"
  chown ${APPID}: "\$DATA/update-status.json" 2>/dev/null || true
}
# A failure says which command failed, in the dashboard too.
trap 'status error "Bijwerken mislukte bij: \$BASH_COMMAND. Logboek: journalctl -u ${APPID}-update"' ERR
status checking "Zoeken naar een nieuwe versie..."
# systemd starts this without HOME; and git refuses a folder of another user (cloned by you, run as root) unless
# it is marked safe. Both only for this run, nothing in your git settings changes.
export HOME="\${HOME:-/root}" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="\$SRC"
cd "\$SRC"
owner="\$(stat -c %u:%g "\$SRC")"
# The repository moved from CodeAura/SpotiParty to CodeAura/FeestDisplay.
if git remote get-url origin | grep -q "CodeAura/SpotiParty"; then git remote set-url origin https://github.com/CodeAura/FeestDisplay.git; fi
git fetch -q --tags --force origin
# sed, not head: head stops reading early, and with pipefail that fails the whole line.
latest="\$(git tag -l 'v[0-9]*' --sort=-v:refname | sed -n 1p)"
[ -n "\$latest" ] || { echo "Geen release gevonden op GitHub."; status error "Geen release gevonden op GitHub."; exit 0; }
# Only forward: a checkout that already contains this release (or is newer) stays as it is.
if git merge-base --is-ancestor "\$latest" HEAD; then
  echo "FeestDisplay is bijgewerkt (\$(git describe --tags --always))."
  status uptodate "FeestDisplay is al bijgewerkt."
  exit 0
fi
if [ -n "\$(git status --porcelain --untracked-files=no)" ]; then
  echo "Er zijn eigen wijzigingen in \$SRC: niet bijgewerkt naar \$latest." >&2
  status error "Er zijn eigen wijzigingen op de server: niet bijgewerkt."
  exit 1
fi
# Never in the middle of a party: with music playing, the next night.
if [ "\$NOW" != "--now" ] && command -v python3 >/dev/null && python3 - "\$PORT" <<'PY'
import json, sys, urllib.request
try:
    with urllib.request.urlopen(f"http://127.0.0.1:{sys.argv[1]}/api/guest?voter=updater", timeout=5) as r:
        sys.exit(0 if json.load(r).get("song") else 1)
except Exception:
    sys.exit(1)
PY
then
  echo "Er speelt muziek: \$latest wordt de volgende nacht geïnstalleerd (of nu met: ${APPID}-update --now)."
  status waiting "Er speelt muziek: \$latest komt vannacht, of druk op Nu bijwerken."
  exit 0
fi
echo "FeestDisplay bijwerken naar \$latest"
status installing "Bijwerken naar \$latest... De Hub start zo opnieuw."
git -c advice.detachedHead=false checkout -q "\$latest"
chown -R "\$owner" "\$SRC"   # git ran as root: the folder stays its owner's
exec "\$SRC/server/install.sh" --port "\$PORT"
EOF
  chmod 755 "$UPD"
  cat > "$UPD_SVC" <<EOF
[Unit]
Description=FeestDisplay Hub: update to the newest release
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=$UPD
EOF
  cat > "$UPD_TIMER" <<EOF
[Unit]
Description=FeestDisplay Hub: look for a new release every night

[Timer]
OnCalendar=*-*-* 04:30
RandomizedDelaySec=30min
Persistent=true

[Install]
WantedBy=timers.target
EOF
  # "Nu bijwerken" in the dashboard: the Hub (no rights of its own) drops this file, systemd starts the updater.
  cat > "$UPD_PATH" <<EOF
[Unit]
Description=FeestDisplay Hub: update when the dashboard asks

[Path]
PathExists=$DATA/update-now
Unit=${APPID}-update.service

[Install]
WantedBy=paths.target
EOF
  systemctl daemon-reload
  systemctl enable --now ${APPID}-update.timer >/dev/null 2>&1
  systemctl enable --now ${APPID}-update.path >/dev/null 2>&1
elif [ "$AUTOUPDATE" = 0 ]; then
  systemctl disable --now ${APPID}-update.timer ${APPID}-update.path 2>/dev/null || true
  rm -f "$UPD" "$UPD_SVC" "$UPD_TIMER" "$UPD_PATH"
  systemctl daemon-reload
else
  echo "→ Geen automatische updates: deze map is geen git-kloon (installeer met git clone voor updates)."
fi

if [ "$FIREWALL" = 1 ]; then
  if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
    echo "→ ufw: poort $PORT/tcp en 8771/udp open"
    ufw allow "$PORT/tcp" >/dev/null && ufw allow 8771/udp >/dev/null
  elif command -v firewall-cmd >/dev/null && firewall-cmd --state >/dev/null 2>&1; then
    echo "→ firewalld: poort $PORT/tcp en 8771/udp open"
    firewall-cmd -q --permanent --add-port="$PORT/tcp" && firewall-cmd -q --permanent --add-port=8771/udp && firewall-cmd -q --reload
  else
    echo "→ Geen actieve ufw of firewalld gevonden: niets aangepast."
  fi
fi

# Wait for the hub (it writes its settings, with a new PIN, on the first start).
for _ in $(seq 1 20); do
  [ -s "$DATA/hub.json" ] && break
  sleep 0.5
done
PIN="$("$PY" -c 'import json,sys; print(json.load(open(sys.argv[1])).get("pin", ""))' "$DATA/hub.json" 2>/dev/null || true)"
IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
[ -n "$IP" ] || IP="<ip-van-deze-server>"

echo
echo "FeestDisplay Hub draait."
if [ -z "$PIN" ]; then
  echo "  Dashboard:  http://$IP:$PORT/        Open het en kies je PIN (de eerste keer)."
else
  echo "  Dashboard:  http://$IP:$PORT/        PIN: $PIN"
fi
echo "  Scherm:     http://$IP:$PORT/scherm/  (open dit op een tv, tablet of pc)"
echo "  Gasten:     http://$IP:$PORT/gast"
echo
echo "Status:  systemctl status ${APPID}-hub     Logboek:  journalctl -u ${APPID}-hub -f"
[ -x "$UPD" ] && echo "Updates: elke nacht vanzelf (journalctl -u ${APPID}-update), of nu: sudo ${APPID}-update"
if [ "$FIREWALL" = 0 ] && { command -v ufw >/dev/null || command -v firewall-cmd >/dev/null; }; then
  echo "Staat er een firewall aan? Zet dan poort $PORT/tcp en 8771/udp open, of start dit script met --firewall."
fi
