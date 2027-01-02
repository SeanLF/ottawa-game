#!/bin/sh
cd "$(dirname "$0")/../.." || exit 1
tool=$1; shift
exec uv run --no-project --offline --python 3.13 --with playwright==1.66.1 python src/life/people/$tool.py "$@"
