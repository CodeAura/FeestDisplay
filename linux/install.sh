#!/usr/bin/env bash
# A FeestDisplay screen on Linux: Fedora, SteamOS (Steam Deck), Ubuntu, Arch, ... No sudo needed: everything goes in
# your own home folder, so it also works on SteamOS, where the system is read-only.
#
#   ./linux/install.sh                        # FeestDisplay in the app menu; it finds the Hub on the network itself
#   ./linux/install.sh --hub 192.168.1.20     # always that Hub (port 8770 unless you add one: 192.168.1.20:8771)
#   ./linux/install.sh --name "Steam Deck"    # this screen's name in the Hub dashboard
#   ./linux/install.sh --autostart            # also open the screen by itself after you log in
#   ./linux/install.sh --uninstall
#
# The Hub runs elsewhere (the desktop app on a PC or Mac, a Raspberry Pi, a server); a Linux server or this
# computer can run it too: sudo ./server/install.sh. The screen needs a browser: Chromium (best) or Firefox.
set -euo pipefail

SELF="$(cd "$(dirname "$0")" && pwd)"   # linux/ in the FeestDisplay folder, or the installed copy
DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
# Until 4.6 the app was called SpotiParty: a screen installed then keeps its folders under that name.
APPID=feestdisplay
[ -d "$DATA/spotiparty" ] && APPID=spotiparty
CONF_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/${APPID}"
DEST="$DATA/${APPID}"
APP="$DATA/applications/${APPID}.desktop"
ICON="$DATA/icons/hicolor/scalable/apps/${APPID}.svg"
AUTO="${XDG_CONFIG_HOME:-$HOME/.config}/autostart/${APPID}.desktop"
HUB="" NAME="" AUTOSTART=0 UNINSTALL=0
while [ $# -gt 0 ]; do
  case "$1" in
    --hub) HUB="$2"; shift ;;
    --name) NAME="$2"; shift ;;
    --autostart) AUTOSTART=1 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "Onbekende optie: $1 (zie --help)" >&2; exit 2 ;;
  esac
  shift
done

if [ "$(id -u)" -eq 0 ]; then
  echo "Start dit zonder sudo: het scherm komt in je eigen gebruikersmap." >&2
  exit 1
fi

if [ "$UNINSTALL" = 1 ]; then
  rm -rf "$DEST" "$CONF_DIR" "$APP" "$ICON" "$AUTO"
  command -v update-desktop-database >/dev/null && update-desktop-database "$DATA/applications" 2>/dev/null || true
  echo "FeestDisplay-scherm verwijderd. (Staat het in Steam, haal het daar zelf weg.)"
  exit 0
fi

[ -f "$SELF/screen.sh" ] || { echo "screen.sh ontbreekt naast dit script: start het vanuit de FeestDisplay-map." >&2; exit 1; }
command -v python3 >/dev/null || { echo "Python 3 ontbreekt. Fedora: sudo dnf install python3" >&2; exit 1; }

# A bare IP gets the Hub's usual port.
if [ -n "$HUB" ]; then
  HUB="${HUB#http://}"; HUB="${HUB%%/*}"
  case "$HUB" in *:*) ;; *) HUB="$HUB:8770" ;; esac
fi

echo "→ Bestanden naar $DEST"
mkdir -p "$DEST" "$CONF_DIR" "$(dirname "$APP")" "$(dirname "$ICON")"
if [ "$SELF" != "$DEST" ]; then   # run again from the installed copy (to change --hub or --name): nothing to copy
  cp "$SELF/screen.sh" "$SELF/install.sh" "$DEST/"
  [ -f "$SELF/../brand/feestdisplay-app-icon.svg" ] && cp "$SELF/../brand/feestdisplay-app-icon.svg" "$ICON"
fi
chmod +x "$DEST/screen.sh" "$DEST/install.sh"

# Settings: keep what is there, change only what was given.
OLD_HUB="" OLD_NAME=""
if [ -f "$CONF_DIR/screen.conf" ]; then
  # shellcheck source=/dev/null
  OLD_HUB="$(HUB=""; . "$CONF_DIR/screen.conf"; echo "$HUB")"
  # shellcheck source=/dev/null
  OLD_NAME="$(NAME=""; . "$CONF_DIR/screen.conf"; echo "$NAME")"
fi
HUB="${HUB:-$OLD_HUB}"
NAME="${NAME:-${OLD_NAME:-$(hostname 2>/dev/null || echo Linux)}}"
printf 'HUB=%q\nNAME=%q\n' "$HUB" "$NAME" > "$CONF_DIR/screen.conf"

echo "→ FeestDisplay in het app-menu"
cat > "$APP" <<EOF
[Desktop Entry]
Type=Application
Name=FeestDisplay
GenericName=Feestscherm
Comment=Het FeestDisplay-scherm op volledig scherm
Exec=$DEST/screen.sh
Icon=${APPID}
Terminal=false
Categories=AudioVideo;Audio;Player;
EOF
command -v update-desktop-database >/dev/null && update-desktop-database "$DATA/applications" 2>/dev/null || true

if [ "$AUTOSTART" = 1 ]; then
  echo "→ Opent vanzelf na het inloggen"
  mkdir -p "$(dirname "$AUTO")"
  cp "$APP" "$AUTO"
  echo "X-GNOME-Autostart-enabled=true" >> "$AUTO"
fi

# Is there a browser for it?
BROWSER=""
for b in chromium chromium-browser google-chrome-stable google-chrome brave-browser microsoft-edge-stable firefox; do
  command -v "$b" >/dev/null && { BROWSER="$b"; break; }
done
if [ -z "$BROWSER" ] && command -v flatpak >/dev/null; then
  for a in org.chromium.Chromium com.google.Chrome com.brave.Browser com.microsoft.Edge io.github.ungoogled_software.ungoogled_chromium org.mozilla.firefox; do
    flatpak info "$a" >/dev/null 2>&1 && { BROWSER="$a (Flatpak)"; break; }
  done
fi

. /etc/os-release 2>/dev/null || true
echo
echo "✅ Het FeestDisplay-scherm staat erop: zoek FeestDisplay in je app-menu."
echo "   Hub: ${HUB:-wordt vanzelf gezocht op je netwerk}   Naam in het dashboard: $NAME"
if [ -z "$BROWSER" ]; then
  echo
  echo "⚠️  Nog geen browser gevonden. Installeer Chromium:"
  if [ "${ID:-}" = steamos ] || [ "${ID:-}" = bazzite ] || [ -e /run/ostree-booted ]; then   # read-only systems: Flatpak
    echo "   Open Discover (of Bazaar), zoek Chromium en installeer het (of: flatpak install --user flathub org.chromium.Chromium)."
  elif [ "${ID:-}" = fedora ] || [ "${ID_LIKE:-}" = fedora ]; then
    echo "   sudo dnf install chromium"
  else
    echo "   via je pakketbeheer of: flatpak install --user flathub org.chromium.Chromium"
  fi
else
  echo "   Browser: $BROWSER"
fi
if [ "${ID:-}" = steamos ] || [ "${ID:-}" = bazzite ]; then
  echo
  echo "Steam Deck / Bazzite: wil je het scherm in Game Mode? Open Steam hier in Desktop Mode, kies"
  echo "   Games → Add a Non-Steam Game to My Library → FeestDisplay → Add Selected Programs."
fi
