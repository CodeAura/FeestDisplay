#!/usr/bin/env bash
# Updates FeestDisplay on this Pi to the newest release on GitHub (the highest v* tag). pi/install.sh puts this file at
# /usr/local/sbin/feestdisplay-update. Run by a timer every night, by "Bijwerken" in the dashboard (the Hub drops
# update-now in its data folder, a systemd path unit starts this), or by hand:  sudo feestdisplay-update [--now]
set -euo pipefail
ROOT="${FEESTDISPLAY_ROOT:-}"   # only for tools/test_pi.py
APPID="$(basename "$0" -update)"
DATA="$ROOT/var/lib/$APPID"
# The choices made at installing: SRC, RUN_USER, HUB, SCREEN, HUB_URL, NAME (written by install.sh, root's own file).
. "$ROOT/etc/$APPID-pi.conf"
NOW="${1:-}"
# Asked from the dashboard: that is "now", music or not.
if [ -e "$DATA/update-now" ]; then rm -f "$DATA/update-now"; NOW=--now; fi
# What the dashboard shows under Updates (quotes and backslashes out: it is JSON). A Pi that is only a screen has none.
status() {
  echo "$2"
  [ "$HUB" = 1 ] && [ -d "$DATA" ] || return 0
  printf '{"state": "%s", "msg": "%s", "at": %s}\n' "$1" "$(printf '%s' "$2" | tr -d '"\\' | tr '\n' ' ')" "$(date +%s)" > "$DATA/update-status.json"
  chown "$RUN_USER" "$DATA/update-status.json" 2>/dev/null || true
}
trap 'status error "Bijwerken mislukte bij: $BASH_COMMAND. Logboek: journalctl -u $APPID-update"' ERR
status checking "Zoeken naar een nieuwe versie..."
# systemd starts this without HOME; and git refuses a folder of another user unless it is marked safe. Only this run.
export HOME="${HOME:-/root}" GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0="$SRC"
cd "$SRC"
owner="$(stat -c %u:%g "$SRC")"
git fetch -q --tags --force origin
latest="$(git tag -l 'v[0-9]*' --sort=-v:refname | sed -n 1p)"
[ -n "$latest" ] || { status error "Geen release gevonden op GitHub."; exit 0; }
# Only forward: a checkout that already contains this release (or is newer) stays as it is.
if git merge-base --is-ancestor "$latest" HEAD; then status uptodate "FeestDisplay is al bijgewerkt."; exit 0; fi
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  status error "Er zijn eigen wijzigingen in $SRC: niet bijgewerkt naar $latest."; exit 1
fi
# Never in the middle of a party. A Pi that is only a screen asks the Hub it follows; no Hub found is no party.
if [ "$NOW" != "--now" ] && python3 - "$HUB" "$HUB_URL" "$SRC/desktop" <<'PY'
import json, sys, urllib.request
own, url, desktop = sys.argv[1:]
addr = "127.0.0.1:8770" if own == "1" else url.split("://")[-1].strip("/")
try:
    if not addr:
        sys.path.insert(0, desktop)
        sys.dont_write_bytecode = True
        import sp_find
        addr = (sp_find.find() or ("",))[0]
    if addr and ":" not in addr:
        addr += ":8770"
    with urllib.request.urlopen(f"http://{addr}/api/guest?voter=updater", timeout=5) as r:
        sys.exit(0 if json.load(r).get("song") else 1)
except Exception:
    sys.exit(1)
PY
then status waiting "Er speelt muziek: $latest komt de volgende nacht, of druk op Bijwerken."; exit 0; fi
status installing "Bijwerken naar $latest... FeestDisplay start zo opnieuw."
# On a branch (git clone): move it along, so git pull keeps working too.
if ! { git symbolic-ref -q HEAD >/dev/null && git merge -q --ff-only "$latest" 2>/dev/null; }; then
  git -c advice.detachedHead=false checkout -q "$latest"
fi
chown -R "$owner" "$SRC"   # git ran as root: the folder stays its owner's
export SUDO_USER="$RUN_USER"
exec bash "$SRC/pi/install.sh"
