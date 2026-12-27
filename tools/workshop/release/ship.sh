#!/bin/sh
cd /Users/sean/Developer/ottawa-workshop/lanes/lead && sh open/release.sh >/tmp/rel-public.log 2>&1
tail -4 /tmp/rel-public.log
