#!/bin/sh
cd "$(dirname "$0")" || exit 1
sh py.sh kit.py >out/kit.log 2>&1 || {
  tail -5 out/kit.log; exit 1
}
node ../src/place/street/furniture/bake-packed-props.ts out/raw out/models/kit >out/pack.log 2>&1 || {
  tail -5 out/pack.log; exit 1
}
tail -1 out/pack.log
exec sh py.sh furniture.py "$@"
