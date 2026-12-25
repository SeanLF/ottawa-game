#!/bin/sh
cd "$(dirname "$0")" || exit 1
export BRIDGES="${BRIDGES:-cache/bridges29.json}"
P="nice -n 10 uv run --no-project --offline --python 3.13 --with rasterio --with scipy --with opencv-python-headless --with shapely --with pyproj --with pillow==13.0.0 --with numpy python"
date +%T
$P frozen.py start || exit 1
$P -c "import sys; sys.argv=['x','signals']; import furniture,signals; s=furniture.kept('signals',signals.signals); print('signals',{k:len(v) for k,v in s.items()})" || exit 1
date +%T
$P -c "import sys; sys.argv=['x','covers']; import furniture,covers; print('covers',len(furniture.kept('covers',covers.rows)))" > out/covers32.log 2>&1 &
C=$!
$P -c "import sys; sys.argv=['x','rows']; import furniture,place; print('rows',len(furniture.kept('rows',place.rows)))" || exit 1
date +%T
wait $C; echo "covers exit $?"; tail -2 out/covers32.log
date +%T
$P frozen.py end || exit 1
