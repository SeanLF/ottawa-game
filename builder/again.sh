#!/bin/sh
cd "$(dirname "$0")" || exit 1
export BRIDGES="${BRIDGES:-cache/bridges29.json}"
sh py.sh frozen.py start || exit 1
sh py.sh -c "import sys; sys.argv=['x','rows']; import furniture,place; print('rows',len(furniture.kept('rows',place.rows)))" || exit 1
sh py.sh frozen.py end || exit 1
node ../src/place/street/furniture/bake-packed-props.ts out/raw out/models/kit >out/pack.log 2>&1 || exit 1
tail -1 out/pack.log
sh finish.sh
