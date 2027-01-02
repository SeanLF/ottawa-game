#!/bin/sh
cd "$(dirname "$0")" || exit 1
test $# -eq 0 || sh py.sh kit.py "$@" >out/kit.log 2>&1 || {
  tail -5 out/kit.log; exit 1
}
node ../src/place/street/furniture/bake-packed-props.ts out/raw out/models/kit >out/pack.log 2>&1 || {
  tail -5 out/pack.log; exit 1
}
tail -1 out/pack.log
sh py.sh furniture.py rows covers signals || exit 1
sh py.sh check_signals.py
a=$?
sh py.sh check_furniture.py
b=$?
sh py.sh check_covers.py
c=$?
echo "checks $a $b $c"
exit $((a + b + c))
