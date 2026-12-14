#!/usr/bin/env bash
# Builds FeestDisplay for Linux as one AppImage: desktop/dist/FeestDisplay-linux-x86_64.AppImage
# It runs without installing on Fedora, Bazzite, SteamOS (Steam Deck), Ubuntu, Arch, ...
#
#   ./desktop/build-linux.sh
#   PYTHON=/path/to/python3 ./desktop/build-linux.sh   # a specific Python (3.10 or newer, with Tk)
#
# Needs a Python with Tk, its shared library and objdump (Ubuntu/Debian: sudo apt install python3-tk python3-venv
# libpython3-dev binutils) and an internet connection for PyInstaller and appimagetool. Build on the oldest Linux you want to support (GitHub Actions: Ubuntu 22.04).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
OUT="$ROOT/desktop/dist"
WORK="$ROOT/desktop/build/linux"
ARCH="$(uname -m)"
PY="${PYTHON:-python3}"
"$PY" -c 'import sys, tkinter; sys.exit(not (sys.version_info >= (3, 10) and tkinter.TkVersion >= 8.6))' 2>/dev/null \
  || { echo "Geen Python 3.10+ met Tk 8.6. Ubuntu/Debian: sudo apt install python3-tk python3-venv" >&2; exit 1; }
VERSION="$(sed -n 's/^VERSION = "\(.*\)"/\1/p' "$ROOT/desktop/sp_version.py")"
echo "→ FeestDisplay $VERSION voor Linux ($ARCH), Python $("$PY" -c 'import sys; print(sys.version.split()[0])')"

mkdir -p "$WORK" "$OUT"
[ -x "$WORK/venv/bin/python" ] || "$PY" -m venv "$WORK/venv"
"$WORK/venv/bin/pip" install --quiet --upgrade pyinstaller pillow certifi

echo "→ PyInstaller"
# One folder (not one file): inside an AppImage it starts at once instead of unpacking itself every time.
"$WORK/venv/bin/pyinstaller" --noconfirm --clean --windowed --name FeestDisplay \
  --add-data "$ROOT/web:web" --add-data "$ROOT/hub:hub" --add-data "$ROOT/brand/app:brand/app" --paths "$ROOT/hub" \
  --hidden-import sp_party --hidden-import sp_lights \
  --distpath "$WORK/dist" --workpath "$WORK/work" --specpath "$WORK/spec" \
  "$ROOT/desktop/feestdisplay_app.py" > "$WORK/pyinstaller.log" 2>&1 \
  || { tail -30 "$WORK/pyinstaller.log"; exit 1; }

echo "→ AppDir"
APPDIR="$WORK/FeestDisplay.AppDir"
rm -rf "$APPDIR"
mkdir -p "$APPDIR/usr/lib" "$APPDIR/usr/share/icons/hicolor/128x128/apps" "$APPDIR/usr/share/applications"
cp -R "$WORK/dist/FeestDisplay" "$APPDIR/usr/lib/feestdisplay"
cp "$ROOT/brand/app/window-icon.png" "$APPDIR/feestdisplay.png"
cp "$ROOT/brand/app/window-icon.png" "$APPDIR/usr/share/icons/hicolor/128x128/apps/feestdisplay.png"
cat > "$APPDIR/feestdisplay.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=FeestDisplay
GenericName=Feestscherm
Comment=Het feestscherm en de Hub voor je Spotify-feest
Exec=FeestDisplay %U
Icon=feestdisplay
Terminal=false
StartupWMClass=FeestDisplay
Categories=AudioVideo;Audio;Player;
X-AppImage-Version=$VERSION
EOF
cp "$APPDIR/feestdisplay.desktop" "$APPDIR/usr/share/applications/"
cat > "$APPDIR/AppRun" <<'EOF'
#!/bin/sh
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/usr/lib/feestdisplay/FeestDisplay" "$@"
EOF
chmod +x "$APPDIR/AppRun"

echo "→ AppImage"
TOOL="$WORK/appimagetool-$ARCH.AppImage"
if [ ! -x "$TOOL" ]; then
  curl -fsSL -o "$TOOL" "https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-$ARCH.AppImage"
  chmod +x "$TOOL"
fi
# Without FUSE (a build machine, a container): the tool unpacks itself.
APPIMAGE_EXTRACT_AND_RUN=1 ARCH="$ARCH" VERSION="$VERSION" "$TOOL" --no-appstream "$APPDIR" \
  "$OUT/FeestDisplay-linux-$ARCH.AppImage" > "$WORK/appimagetool.log" 2>&1 \
  || { tail -30 "$WORK/appimagetool.log"; exit 1; }
chmod +x "$OUT/FeestDisplay-linux-$ARCH.AppImage"
ls -lh "$OUT/FeestDisplay-linux-$ARCH.AppImage"
