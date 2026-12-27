#!/bin/sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
if [ "$(git -C grow rev-parse HEAD)" != "$(git -C grow rev-parse lead)" ]; then
  git -C grow merge --ff-only lead | tail -1
  sh "$HERE/again.sh"
fi
curl -s -m 10 -o /dev/null -w "/kinds %{http_code}\n" http://127.0.0.1:8318/kinds
sh "$HERE/live.sh" | tail -1
