#!/bin/bash
# The Android Hub app for a release: builds it, checks the version and the signing key, and puts it with the release.
# Every release needs it: the app looks for updates in CodeAura/FeestDisplay's newest release.
#
#   tools/release_hub_app.sh           build and check only (do this before tagging)
#   tools/release_hub_app.sh publish   ... and upload it to the release of this version, then check what is online
set -euo pipefail
cd "$(dirname "$0")/.."
REPO=CodeAura/FeestDisplay
# The certificate of every published version. Another one: Android refuses the update on every phone.
CERT=fc3f6123deef1352092bf322442c9d153f1c57ba83598138a4f3bc4fa1eaf2dc
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
TOOLS="$ANDROID_HOME/build-tools/34.0.0"
VERSION=$(sed -n 's/^VERSION = "\(.*\)"/\1/p' desktop/sp_version.py)
stop() { echo "FOUT: $*" >&2; exit 1; }

[ -f ~/.spotiparty/hub-app.properties ] || stop "de sleutel ~/.spotiparty/hub-app.properties ontbreekt. Zet je kopie terug."
(cd android/hub && ./gradlew --no-daemon -q assembleRelease)
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
APK="$OUT/FeestDisplay-Hub.apk"
cp android/hub/app/build/outputs/apk/release/app-release.apk "$APK"
[[ "$("$TOOLS/apksigner" verify --print-certs "$APK")" == *"$CERT"* ]] || stop "de app is met een andere sleutel ondertekend."
[[ "$("$TOOLS/aapt2" dump badging "$APK")" == *"versionName='$VERSION'"* ]] || stop "de app heeft niet versie $VERSION."
echo "ok  app $VERSION, met de goede sleutel"
[ "${1:-}" = publish ] || exit 0

gh release upload "v$VERSION" "$APK" --repo "$REPO" --clobber
curl -sfL -o "$OUT/online.apk" "https://github.com/$REPO/releases/download/v$VERSION/FeestDisplay-Hub.apk"
cmp "$APK" "$OUT/online.apk" || stop "het bestand online is anders dan het gebouwde."
echo "ok  online bij v$VERSION"
