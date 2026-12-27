#!/bin/sh
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
one() {
  "$W/tools/brush/brush-app-aarch64-apple-darwin/brush_app" "$PWD/$1/$2" --total-steps 7000 --growth-stop-iter 5000 --sh-degree 1 --max-splats 1500000 --eval-split-every 8 --eval-every 7000 --eval-save-to-disk --export-every 7000 --export-path "$PWD/$1/out-$2" --export-name "splat_{iter}.ply" >"$1/train-$2.log" 2>&1
  date "+$1 $2 ends %H:%M:%S, code $?"
}
date "+begins %H:%M:%S"
one summer flat2
one summer dense
one winter dense
