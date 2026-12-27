#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for _ in 1 2 3; do npx --no-install biome format --write --log-level=error .; done
for _ in 1 2; do ruff format --quiet .; done
git ls-files '*.sh' mise-tasks | xargs shfmt -i 2 -ci -w
