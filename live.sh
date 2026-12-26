#!/bin/sh
# An open tab still asks for parts of the version it was loaded with, so the files of the last two days stay.
set -e
cd "$(dirname "$0")/../web"
git merge --ff-only lead | tail -1
npx vite build --logLevel error
find dist/assets -type f -mtime +2 -delete
echo "live: $(git log --oneline -1)"
