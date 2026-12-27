#!/bin/sh
# Writes the answers of the city anew. The server reads them as files, so it does not have to stop.
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W/grow" || exit 1
exec sh "$HERE/../../builder/py.sh" "$HERE/../../builder/freeze.py"
