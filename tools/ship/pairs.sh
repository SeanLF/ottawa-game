#!/bin/bash
# pairs.sh <pairs> <build a> <build b> [query]: opens two builds of run/ by turns and measures each with shadermem.py (time to open, memory, ms a frame). One pair holds the lock of heavy.sh; starts only when no browser runs and the load is below 14
here=$(cd "$(dirname "$0")" && pwd)
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
n=$1
a=$2
b=$3
q=${4:-'?style=today&hour=13'}
if [ -n "$PAIR" ]; then
  for d in $a $b; do
    for _ in $(seq 200); do
      ps -Ao comm | grep -q ms-playwright || [ "$(sysctl -n vm.loadavg | awk '{print ($2<14)}')" = 0 ] || break
      sleep 2
    done
    p=8761
    [ $d = $b ] && p=8762
    echo "$d $(timeout 80 uv run -q --with playwright --no-project python "$here/shadermem.py" http://127.0.0.1:$p/ "$q" 2>&1 | tail -1)"
  done; exit
fi
cd "$W/lanes/gpu" || exit 1
pids=()
for s in "8761 $a" "8762 $b"; do
  set -- $s
  node_modules/.bin/vite preview --bypass-lock --port $1 --strictPort --host 127.0.0.1 --outDir "$W/run/$2" >/dev/null 2>&1 &
  pids+=($!)
done
trap 'kill "${pids[@]}" 2>/dev/null' EXIT
sleep 3
for _ in $(seq "$n"); do PAIR=1 SOLO=1 "$here/heavy.sh" "$here/pairs.sh" "$n" "$a" "$b" "$q"; done | tee "$W/run/pairs-$a-$b.txt"
python3 -I - "$W/run/pairs-$a-$b.txt" <<'P'
import re,sys
r={}
for l in open(sys.argv[1]):
    m=re.search(r"^(\S+) .*text ([\d.]+) MB, open ([\d.]+) s.*'gpu', (\d+)\), \('page', (\d+)\).*?([\d.]+) ms a frame, page most \((\d+)",l)
    if m: r.setdefault(m[1],[]).append([float(x) for x in m.groups()[1:]])
for k,name in enumerate(('shader text MB','open s','graphics MB','page after MB','ms a frame','page highest MB')):
    print(name,' | '.join(f"{d} {sorted(x[k] for x in v)} middle {sorted(x[k] for x in v)[len(v)//2]}" for d,v in r.items()))
P
