#!/bin/sh
set -e
cd /Users/sean/Developer/ottawa-3000/.work/splat
if [ "$(git -C grow rev-parse HEAD)" != "$(git -C grow rev-parse lead)" ]; then
  git -C grow merge --ff-only lead | tail -1
  sh tools/again.sh
fi
curl -s -m 10 -o /dev/null -w "/kinds %{http_code}\n" http://127.0.0.1:8318/kinds
sh tools/live.sh | tail -1
