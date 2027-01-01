#!/bin/sh
# queue.sh <lane>...: ships lanes as soon as no browser runs and the Mac is quiet; says SHIPPED or NOT SHIPPED, the reason, and whether the live page is the new build
main() {
  here=$(cd "$(dirname "$0")" && pwd)
  W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
  cd "$W" || exit 1
  log=run/ship-$(
    IFS=-
    echo "$*"
  ).log
  for _ in $(seq 1800); do
    ps -Ao comm | grep -q ms-playwright || [ "$(sysctl -n vm.loadavg | awk '{print ($2<16)}')" = 0 ] || break
    sleep 1
  done
  echo "start $(date +%T)"
  if sh "$here/ship.sh" "$@" >"$log" 2>&1; then said=SHIPPED; else said="NOT SHIPPED"; fi
  [ "$(curl -s 127.0.0.1:8403/ | md5)" = "$(md5 -q lanes/edges/dist/index.html)" ] && same="live page is what lanes/edges/dist holds" || same="LIVE PAGE DIFFERS"
  echo "$said, $same"
  [ "$said" = SHIPPED ] || grep -vE '^time' "$log" | tail -12
}
{
  main "$@"
  exit
}
