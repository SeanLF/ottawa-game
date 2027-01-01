#!/bin/sh
# settings.sh NAME: says the value of NAME from ship.env in the workshop folder, the one place that reads it
set -eu
file=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}/ship.env
name=$1
unset "$name"
if [ -f "$file" ]; then
  # shellcheck source=/dev/null
  . "$file"
fi
eval "value=\${$name:-}"
[ -n "$value" ] || {
  echo "ship: $name is not set; write it in $file, as tools/ship/ship.env.example shows" >&2
  exit 1
}
printf '%s\n' "$value"
