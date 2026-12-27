#!/bin/sh
# The version before this one is live again. Its code stays under the tag `before`.
cd "$(dirname "$0")/.." && rsync -a dist-before/ web/dist/ && echo "back at $(git -C web log --oneline -1 before)"
