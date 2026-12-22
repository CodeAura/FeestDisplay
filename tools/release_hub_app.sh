#!/bin/bash
# The Android apps for a release, the Hub app (phone) and the TV app: builds them, checks the version and the signing
# key, and puts them with the release. Every release needs both: the Hub app looks for updates in CodeAura/FeestDisplay's
# newest release, and the manual links to the TV app there.
#
#   tools/release_hub_app.sh           build and check only (do this before tagging)
#   tools/release_hub_app.sh publish   ... and upload them to the release of this version, then check what is online
#   APPS=tv tools/release_hub_app.sh publish   only the TV app (or APPS=hub)
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=CodeAura/FeestDisplay
# The certificate of every published version. Another one: Android refuses the update on every phone and tv.
CERT=fc3f6123deef1352092bf322442c9d153f1c57ba83598138a4f3bc4fa1eaf2dc
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
TOOLS="$ANDROID_HOME/build-tools/34.0.0"
VERSION=$(sed -n 's/^VERSION = "\(.*\)"/\1/p' desktop/sp_version.py)
stop() { echo "FOUT: $*" >&2; exit 1; }

[ -f ~/.spotiparty/hub-app.properties ] || stop "de sleutel ~/.spotiparty/hub-app.properties ontbreekt. Zet je kopie terug."
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
for app in ${APPS:-hub tv}; do
  case $app in
    hub) DIR=android/hub NAME=FeestDisplay-Hub.apk ;;
    tv) DIR=android/feestdisplay NAME=FeestDisplay-TV.apk ;;
    *) stop "onbekende app: $app" ;;
  esac
  (cd "$DIR" && ./gradlew --no-daemon -q assembleRelease)
  APK="$OUT/$NAME"
  cp "$DIR/app/build/outputs/apk/release/app-release.apk" "$APK"
  [[ "$("$TOOLS/apksigner" verify --print-certs "$APK")" == *"$CERT"* ]] || stop "$NAME is met een andere sleutel ondertekend."
  [[ "$("$TOOLS/aapt2" dump badging "$APK")" == *"versionName='$VERSION'"* ]] || stop "$NAME heeft niet versie $VERSION."
  echo "ok  $NAME $VERSION, met de goede sleutel"
done
[ "${1:-}" = publish ] || exit 0

for APK in "$OUT"/FeestDisplay-*.apk; do
  NAME=$(basename "$APK")
  gh release upload "v$VERSION" "$APK" --repo "$REPO" --clobber
  curl -sfL -o "$OUT/online" "https://github.com/$REPO/releases/download/v$VERSION/$NAME"
  cmp "$APK" "$OUT/online" || stop "$NAME online is anders dan het gebouwde."
  echo "ok  $NAME online bij v$VERSION"
done
