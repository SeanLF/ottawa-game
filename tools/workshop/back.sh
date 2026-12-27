#!/bin/sh
cd "$(dirname "$0")/.." && rsync -a dist-before/ web/dist/ && echo "back at $(git -C web log --oneline -1 before)"
