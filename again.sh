#!/bin/sh
# Writes the answers of the city anew. The server reads them as files, so it does not have to stop.
cd /Users/sean/Developer/ottawa-3000/.work/splat/grow || exit 1
exec sh py.sh freeze.py
