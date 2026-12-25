#!/bin/sh
cd "$(dirname "$0")" || exit 1
export BRIDGES="${BRIDGES:-cache/bridges29.json}"
N=$(python3 -c "import re;print(re.search(r'NAME=\"([^\"]+)',open('furniture.py').read())[1])")
sh py.sh check_signals.py "out/models/kit/$N" | tail -1; echo "signals done"
sh py.sh check_covers.py | tail -1
sh py.sh check_fences.py | tail -1
sh py.sh check_furniture.py cache/rows_out.json | grep -v " 0 of at most" | cut -c1-120
sh _pytest.sh -m pytest -q place_test.py snowcap_test.py signals_test.py drawn_test.py fences_test.py roadside_test.py | tail -2
