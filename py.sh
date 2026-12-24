#!/bin/sh
cd /Users/sean/Developer/ottawa-3000/.work/splat/grow || exit 1
exec taskpolicy -c utility nice -n 10 uv run --no-project --offline --python 3.13 --with rasterio --with scipy --with opencv-python-headless --with shapely --with pyproj --with pillow==13.0.0 --with numpy python "$@"
