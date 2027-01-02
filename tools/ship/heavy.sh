#!/bin/sh
# heavy.sh <command>: waits for a free place, then runs the command. Code tests have a place of their own, browsers have two, and SOLO=1 (timing, shipping) takes all three. Who needs a browser stands in one line, first come, first served.
set -u
T=${TMPDIR:-/tmp}
tests="$T/ottawa-tests.lock" one="$T/ottawa-heavy.lock" two="$T/ottawa-heavy-2.lock" line="$T/ottawa-line.lock"
if [ -z "${SOLO:-}" ]; then
  case " $* " in *" node --test "*) exec /usr/bin/lockf -k "$tests" "$@" ;; esac
fi
exec 7>>"$line"
/usr/bin/lockf -s 7 || exit
if [ "${SOLO:-}" ]; then
  exec 8>>"$one" 9>>"$two" 6>>"$tests"
  /usr/bin/lockf -s 8 && /usr/bin/lockf -s 9 && /usr/bin/lockf -s 6 || exit
else
  while :; do
    exec 8>>"$one"
    /usr/bin/lockf -s -t 0 8 && break
    exec 8>>"$two"
    /usr/bin/lockf -s -t 0 8 && break
    sleep 1
  done
fi
exec 7>&-
"$@" 6>&- 7>&- 8>&- 9>&-
