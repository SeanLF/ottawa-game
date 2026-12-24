#!/bin/sh
cd /Users/sean/Developer/ottawa-3000/.work/splat || exit 1
exec timeout 170 uv run --no-project --offline --python 3.13 --with playwright==1.66.1 python -I lanes/furniture-grow/tools/shot.py http://127.0.0.1:8336 "$@"
