#!/bin/sh
# heavy.sh <command>: waits for a free place, then runs the command. Code tests have a place of their own, browsers have two, and SOLO=1 (timing, shipping) takes all three.
set -u
T=${TMPDIR:-/tmp}
tests="$T/ottawa-tests.lock" one="$T/ottawa-heavy.lock" two="$T/ottawa-heavy-2.lock"
BUSY=75
[ "${SOLO:-}" ] && exec /usr/bin/lockf -k "$tests" /usr/bin/lockf -k "$one" /usr/bin/lockf -k "$two" "$@"
case " $* " in *" node --test "*) exec /usr/bin/lockf -k "$tests" "$@" ;; esac
mark=$(mktemp)
trap 'rm -f "$mark"' EXIT
while :; do
  for place in "$one" "$two"; do
    /usr/bin/lockf -k -s -t 0 "$place" sh -c 'rm -f "$1"; shift; exec "$@"' sh "$mark" "$@"
    said=$?
    [ -e "$mark" ] && [ "$said" = "$BUSY" ] || exit "$said"
  done
  sleep 2
done
