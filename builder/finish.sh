#!/bin/sh
cd "$(dirname "$0")" || exit 1
export BRIDGES="${BRIDGES:-cache/bridges29.json}"
N=$(python3 -c "import re;print(re.search(r'NAME=\"([^\"]+)',open('furniture.py').read())[1])")
sh py.sh furniture.py || exit 1
python3 - <<'P'
import json,re
n=re.search(r'NAME="([^"]+)',open("furniture.py").read())[1]; o=json.load(open("out/models/kit/"+n)); json.dump([[o["kinds"][r[0]]["name"],*r[1:5],r[5] if len(r)>5 else None,r[6] if len(r)>6 else 1.0,r[7:]] for v in o["rows"].values() for r in v],open("cache/rows_out.json","w"))
P
sh py.sh fences.py >out/fences.log 2>&1 || {
  tail -5 out/fences.log; exit 1
}
tail -2 out/fences.log | cut -c1-400
(
  sh py.sh check_signals.py "out/models/kit/$N" >out/c1.log 2>&1
  echo "signals $?" >>out/c1.log
) &
(
  sh py.sh check_covers.py >out/c3.log 2>&1
  echo "covers $?" >>out/c3.log
) &
(
  sh py.sh check_fences.py >out/c4.log 2>&1
  echo "fences $?" >>out/c4.log
) &
sh py.sh check_furniture.py cache/rows_out.json >out/c2.log 2>&1
echo "furniture $?" >>out/c2.log
wait
cut -c1-420 out/c1.log out/c3.log out/c4.log
cut -c1-260 out/c2.log
[ "$(grep -hcE "^(signals|covers|furniture|fences) 0$" out/c1.log out/c2.log out/c3.log out/c4.log | paste -sd+ - | bc)" = 4 ]
