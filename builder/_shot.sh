#!/bin/sh
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
exec timeout 560 uv run --no-project --offline --python 3.13 --with playwright==1.66.1 python -I "$HERE/../tools/workshop/shot.py" http://127.0.0.1:8335 "$@"
