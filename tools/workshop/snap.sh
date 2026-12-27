#!/bin/sh
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
out=$1
secs=$2; shift 2
n=0
for q in "$@"; do
  timeout 50 uv run --no-project --offline --python 3.13 --with playwright==1.66.1 python -I "$HERE/look.py" "$W/bank/$out-$n" "$secs" "$q" 2>&1 | grep -vE "highway-shield|road_shield|office|too many" &
  n=$((n + 1))
done
wait
set --
k=0
while [ $k -lt $n ]; do
  set -- "$@" "$W/bank/$out-$k-0.png"
  k=$((k + 1))
done
uv run --no-project --offline --python 3.13 --with pillow==13.0.0 python -I "$HERE/four.py" "$W/bank/$out-all.png" "$@"
