#!/bin/sh
cd "$(dirname "$0")" || exit 1
V=$(python3 -c "import re;print(re.search(r'cache/(s?t\d+)_',open('tile.py').read())[1])")
N=$(find cache/ -maxdepth 1 -name "${V}_*.json" | wc -l | tr -d ' ')
echo "$V: $N blocks"
[ "$N" -ge 1460 ] || {
  echo "not enough blocks yet"; exit 1
}
sh py.sh -c "import drawn,walks; from land import HERE; (HERE/f'cache/walked_{drawn.VERSION}.json').write_bytes(walks.walks()[0])" || exit 1
sh compute.sh || exit 1
node ../src/place/street/furniture/bake-packed-props.ts out/raw out/models/kit >out/pack.log 2>&1 || exit 1
sh finish.sh || exit 1
F=$(python3 -c "import re;print(re.search(r'NAME=\"([^\"]+)',open('furniture.py').read())[1])")
P=$(python3 -c "import json,sys;print(json.load(open('out/models/kit/'+sys.argv[1]))['pack'])" "$F")
(cd out/models/kit && shasum -a 256 "$F" "$P")
