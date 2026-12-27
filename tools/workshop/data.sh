#!/bin/sh
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
exec node --watch --watch-preserve-output web/src/server/serve.ts "$PWD/grow" "$PWD/web/dist/index.html" "${1:-8318}"
