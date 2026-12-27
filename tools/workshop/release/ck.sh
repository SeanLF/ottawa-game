#!/bin/sh
cd /Users/sean/Developer/ottawa-workshop/lanes/edges || exit 1
(
  npx tsc --noEmit >/tmp/tsc.log 2>&1
  echo "tsc $?" >>/tmp/tsc.log
) &
node --test src/batch.test.ts src/city/sight.test.ts 2>&1 | grep -E '^ℹ (pass|fail)|^✖|Error|expected|actual' | head -14
wait
tail -5 /tmp/tsc.log
