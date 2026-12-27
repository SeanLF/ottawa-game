#!/bin/sh
set -e
cd "$(dirname "$0")/../web"
git merge --ff-only lead | tail -1
npx vite build --logLevel error
find dist/assets -type f -mtime +2 -delete
echo "live: $(git log --oneline -1)"
