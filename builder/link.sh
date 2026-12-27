#!/bin/sh
set -eu
cd "$(dirname "$0")"
data=${1:-${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}/grow}
[ -d "$data/cache" ] || {
  echo "link: no city data in $data" >&2; exit 1
}
for name in cache city folk gtfs models page raw3d rides sheets indoor/photos; do
  [ -L "$name" ] || [ ! -e "$name" ] || {
    echo "link: builder/$name is a real folder; look at it and move it to $data" >&2; exit 1
  }
  ln -sfn "$data/$name" "$name"
done
