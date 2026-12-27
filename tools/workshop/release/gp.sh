#!/bin/sh
exec uv run --no-project --offline --python 3.13 --with numpy --with shapely --with opencv-python-headless --with scipy --with pillow --with pyproj --with requests --with laspy --with rasterio python "$@"
