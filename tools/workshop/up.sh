#!/bin/sh
# Starts the game on this Mac in the Rex session "ottawa-game", one tab for each server: the city's data (8318), the door for saves and notes (8319), the page (8317), the page for the home (8321) and the picture for the iPad (8322).
set -e
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
if [ "${1:-}" ]; then
  N="$(tailscale status --json | jq -r '.Self.DNSName|rtrimstr(".")')"
  case "$1" in
    data) exec sh "$HERE/data.sh" 8318 ;;
    door)
      cd "$W/web"
      OWNER="$(tailscale status --json | jq -r '.User[(.Self.UserID|tostring)].LoginName')"
      export ALSO="$N" OWNER
      exec node --watch --watch-preserve-output src/shell/door.ts "$W/grow/city" "$W/grow/page/models" 8319
      ;;
    page)
      cd "$W/web"
      unset PORT
      export ALSO="$N"
      exec npx vite preview --bypass-lock
      ;;
    home)
      cd "$W/web"
      HOME_AT="$(ipconfig getifaddr en0)"
      export HOME_AT KEYS="$W/keys" NAME_AT="$N" SCREEN="https://$N:8322/" PORT=8321
      exec npx vite preview --bypass-lock --config vite.guest.ts
      ;;
    screen)
      cd "$W/lanes/lead/mirror"
      HOME_AT="$(ipconfig getifaddr en0)"
      export STORE="$W/mirror" LOOKS=1 HOME_AT KEYS="$W/keys" NAME_AT="$N"
      exec node mirror.ts
      ;;
  esac
fi
rex session ls | grep -q '^ottawa-game ' && {
  echo "already there: rex session kill ottawa-game stops it"; exit 1
}
rex session new ottawa-game --window data --keep-open -- sh "$HERE/up.sh" data
for k in door page home screen; do rex window new -s ottawa-game "$k" --focus=false --keep-open -- sh "$HERE/up.sh" "$k"; done
