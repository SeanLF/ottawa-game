#!/bin/sh
cd "$(dirname "$0")" || exit 1
[ -L cache ] && [ -d cache/ ] || {
  echo "builder: no city data here; run: mise run data" >&2; exit 1
}
exec taskpolicy -c utility nice -n 10 uv run --locked --offline python "$@"
