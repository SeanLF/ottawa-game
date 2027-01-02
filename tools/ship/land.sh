#!/usr/bin/env bash
# land.sh <lane>: releases the lane together with every other lane that waits. Joins gpu and the others in, runs every check side by side, ships when all pass and notes the memory of the release in run/course.tsv. When the whole lot fails, the lane is tried alone. Pushing stays a step of its own, after reading the result.
set -u

here=$(cd "$(dirname "$0")" && pwd)
workshop=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
lane=${1:?land.sh needs the name of a lane}
waiting=$workshop/run/train
report=$workshop/run/land-$lane
gpu=$workshop/lanes/gpu
checks=9
with=()

is_clean() { [ -d "$workshop/lanes/$1" ] && [ -z "$(git -C "$workshop/lanes/$1" status --short)" ]; }

join_branch() {
  git -c rerere.enabled=false merge -q "$1" -m "Merge branch '$1' into $lane" && return
  [ "$(git diff --name-only --diff-filter=U)" = tools/ratchet.json ] || return 1
  git checkout -q --theirs tools/ratchet.json &&
    node tools/ratchet.ts --shrink &&
    git add tools/ratchet.json &&
    git commit -q --no-edit
}

run_check() {
  local name=$1
  shift
  "$@" >"$report/$name.txt" 2>&1
  echo "$name $?" >>"$report/result"
}

install_packages() {
  [ -L node_modules ] || return 0
  rm node_modules
  pnpm install --offline --frozen-lockfile >"$report/install.txt" 2>&1 || ln -s ../gpu/node_modules node_modules
}

show_failures() {
  local name
  grep -v ' 0$' "$report/result" | cut -d' ' -f1 | while read -r name; do
    echo "== $name"
    grep -A8 -E '^✖|error|rror:|^rose|^fell' "$report/$name.txt" | head -40
    [ "$name" != biome ] || npx biome check . --reporter=github 2>/dev/null | grep '^::' | head -10
  done
}

run_checks() {
  rm -f "$report/result"
  install_packages
  run_check types npx tsc --noEmit -p . &
  run_check biome npx biome check --error-on-warnings . &
  run_check knip npx knip &
  run_check ratchet node tools/ratchet.ts &
  run_check python ruff check --no-cache . &
  run_check secrets bash mise-tasks/check/secrets &
  run_check shell sh -c "git ls-files '*.sh' mise-tasks | xargs shellcheck --severity=warning" &
  run_check deps npx depcruise src open live functions --config .dependency-cruiser.cjs --ignore-known &
  run_check tests sh "$here/heavy.sh" node --test 'src/**/*.test.ts' &
  wait
  cat "$report/result"
  [ "$(grep -c ' 0$' "$report/result")" = "$checks" ] && return
  show_failures
  return 1
}

ship_lanes() {
  (
    cd "$workshop" || exit 1
    sh "$here/queue.sh" "$@" >run/queue-now.txt 2>&1
    cat run/queue-now.txt
    grep -q '^SHIPPED' run/queue-now.txt
  )
}

release() {
  run_checks && ship_lanes "$@" && return
  mkdir -p "$report/refused"
  cp "${TMPDIR:-/tmp}"/ship-*.log "$report/refused/" 2>/dev/null
  git -C "$gpu" status --short >"$report/refused/status.txt"
  git -C "$gpu" reset -q --keep "$before"
  return 1
}

refuse() {
  echo "not released; gpu is at $before"
  exit 1
}

join_waiting() {
  local ticket other
  for ticket in "$waiting"/*; do
    [ -e "$ticket" ] || continue
    other=$(basename "$ticket")
    is_clean "$other" || continue
    if join_branch "$other" 2>/dev/null; then
      with+=("$other")
    else
      git merge --abort 2>/dev/null
      git reset -q --keep HEAD
      echo "$other does not join $lane and waits for its own turn"
    fi
  done
}

forget_others() {
  local other
  for other in ${with[@]+"${with[@]}"}; do rm -f "$waiting/$other"; done
  with=()
}

read_memory() {
  grep -ohE '"step":"(open|walk)","page":[0-9]+,"textures":[0-9]+' "${TMPDIR:-/tmp}"/ship-memory-*.log 2>/dev/null |
    sort -u |
    sed -E 's/"step":"([a-z]+)","page":([0-9]+),"textures":([0-9]+)/\1 \2+\3/' |
    tr '\n' ' '
}

note_release() {
  local names other row
  names=$(
    IFS=+
    echo "$lane${with[*]+"+${with[*]}"}"
  )
  row=$(printf '%s\t%s\t%s\t%s' "$(date '+%m-%d %H:%M')" "$names" "$(git -C "$gpu" rev-parse --short HEAD)" "$(read_memory)")
  echo "$row" | tee -a "$workshop/run/course.tsv"
  for other in ${with[@]+"${with[@]}"}; do
    echo "$row" >"$workshop/run/went-$other"
    rm -f "$waiting/$other"
  done
}

take_ticket() {
  [ -d "$workshop/lanes/$lane" ] || {
    echo "no lane $lane"
    exit 1
  }
  is_clean "$lane" || {
    echo "$lane has changes that are not committed"
    exit 1
  }
  mkdir -p "$waiting"
  rm -f "$workshop/run/went-$lane"
  touch "$waiting/$lane"
  LANDS=1 exec /usr/bin/lockf -k -t 3600 "${LAND_LOCK:-${TMPDIR:-/tmp}/ottawa-land.lock}" bash "$here/land.sh" "$lane"
}

main() {
  [ -n "${LANDS:-}" ] || take_ticket
  if [ -f "$workshop/run/went-$lane" ]; then
    echo "$lane went out with an earlier release:"
    cat "$workshop/run/went-$lane"
    exit 0
  fi
  rm -f "${waiting:?}/$lane"
  rm -rf "$report"
  mkdir -p "$report"
  git -C "$gpu" merge -q main
  before=$(git -C "$gpu" rev-parse --short HEAD)
  cd "$workshop/lanes/$lane" || exit 1
  # shellcheck source=/dev/null
  [ -z "${LAND_TEST:-}" ] || . "$LAND_TEST"
  join_branch gpu || {
    echo "$lane does not join by itself"
    git status --short | grep -E '^(UU|AA|DU|UD)'
    git merge --abort
    exit 1
  }
  alone=$(git rev-parse HEAD)
  join_waiting
  [ "${#with[@]}" = 0 ] || echo "together: $lane ${with[*]}"
  if ! release "$lane" ${with[@]+"${with[@]}"}; then
    [ "${#with[@]}" != 0 ] || refuse
    echo "together it failed; $lane alone, and each of the others on its own turn"
    git reset -q --keep "$alone"
    forget_others
    release "$lane" || refuse
  fi
  note_release
}
{
  main
  exit
}
