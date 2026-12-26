#!/bin/sh
export OMP_NUM_THREADS=3 VECLIB_MAXIMUM_THREADS=3 OPENBLAS_NUM_THREADS=3 KMP_DUPLICATE_LIB_OK=TRUE
exec nice -n 5 sh /Users/sean/Developer/ottawa-3000/.work/splat/tools/calm.sh "$@"
