#!/bin/sh
cd /Users/sean/Developer/ottawa-workshop/lanes/lead && git merge -q --ff-only edges && PUBLIC=1 npx vite build --logLevel error && LEFT=/tmp/bt-left node open/pack.ts /Users/sean/Developer/ottawa-workshop/grow >/tmp/bt-pack.log 2>&1
grep STOP /tmp/bt-pack.log || sh /Users/sean/Developer/ottawa-workshop/tools/release/ship.sh
tail -4 /tmp/rel-public.log
