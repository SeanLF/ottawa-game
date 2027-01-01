#!/bin/sh
# next.sh: builds the public page from lane gpu, checks it as a release is checked, and puts it on the project named by SHIP_NEXT_PROJECT (the public page itself stays as it is)
set -eu
main() {
  here=$(cd "$(dirname "$0")" && pwd)
  W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
  project=$(sh "$here/settings.sh" SHIP_NEXT_PROJECT)
  cd "$W/lanes/gpu"
  export GROW="$W/grow"
  began=$(date +%s)
  t() { echo "$1 $(($(date +%s) - began)) s"; }
  REPO=https://github.com/SeanLF/ottawa-game PUBLIC=1 npx vite build --logLevel error
  t built
  said=$(mktemp)
  node open/pack.ts "$GROW" >"$said" 2>&1 || {
    tail -20 "$said"; exit 1
  }
  if grep STOP "$said"; then exit 1; fi
  tail -3 "$said"
  t packed
  python3 - <<'P'
import os
p = "dist-public/_headers"; t = open(p).read().rstrip()
if "X-Robots-Tag" not in t: (os.remove(p), open(p, "w").write(t + "\n\n/*\n  X-Robots-Tag: noindex\n"))
P
  [ "${1:-}" = dry ] || PROJECT=$project sh open/release.sh
  t "done"
}
{
  main "$@"
  exit
}
