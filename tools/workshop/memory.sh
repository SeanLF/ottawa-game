#!/bin/sh
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40; do
  p=$(ps -axo pid=,rss=,command= | grep "WebKit.WebContent" | sort -k2 -rn | head -1 | awk '{print $1}')
  echo "$(date +%H:%M) $p $(footprint -p "$p" 2>/dev/null | grep -i 'footprint:' | head -1 | sed 's/.*Footprint/Footprint/;s/(.*//') swap $(sysctl -n vm.swapusage | awk '{print $6}') disk $(df -h /System/Volumes/Data | tail -1 | awk '{print $4}') orphans $(ps -axo ppid=,command= | awk '$1==1 && /multiprocessing/' | wc -l | tr -d ' ')" >>"$W/bank/memory.log"
  sleep 300
done
