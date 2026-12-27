#!/bin/sh
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
[ -e daly/hold ] && {
  echo "held back: daly/hold"; exit 5
}
export OMP_NUM_THREADS=3 VECLIB_MAXIMUM_THREADS=3 KMP_DUPLICATE_LIB_OK=TRUE PYTORCH_ENABLE_MPS_FALLBACK=1
exec lockf -k "$W/bank/chip.lock" nice -n 15 "$W/tools/metalsplat/env/bin/python" -I "$@"
