#!/bin/sh
cd "$(dirname "$0")" || exit 1
exec sh py.sh finds.py "$@"
