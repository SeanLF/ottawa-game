#!/bin/sh
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W/grow" || exit 1
exec sh "$HERE/../../builder/py.sh" "$HERE/../../builder/freeze.py"
