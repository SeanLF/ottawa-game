#!/bin/sh
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
for t in summer winter; do
  date "+$t begins %H:%M:%S"
  "$W/tools/brush/brush-app-aarch64-apple-darwin/brush_app" "$PWD/$t/flat" --total-steps 8000 --growth-stop-iter 6000 --sh-degree 1 --max-splats 1500000 --eval-split-every 8 --eval-every 2000 --eval-save-to-disk --export-every 2000 --export-path "$PWD/$t/out" --export-name "splat_{iter}.ply" >"$t/train.log" 2>&1
  date "+$t ends %H:%M:%S, code $?"
done
