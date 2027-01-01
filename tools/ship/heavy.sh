#!/bin/sh
exec /usr/bin/lockf -k "${TMPDIR:-/tmp}/ottawa-heavy.lock" "$@"
