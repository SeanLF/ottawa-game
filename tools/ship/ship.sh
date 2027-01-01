#!/bin/sh
set -eu
main() {
  here=$(cd "$(dirname "$0")" && pwd)
  W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
  sh "$here/settings.sh" SHIP_LINK_PORT >/dev/null
  [ "${HEAVY:-}" ] || HEAVY=1 SOLO=1 exec "$(dirname "$0")/heavy.sh" env HEAVY=1 sh "$0" "$@"
  lanes=$W/lanes
  kit=$(mktemp -d)
  cp "$here"/* "$kit"
  python3 "$kit/up.py"
  began=$(date +%s)
  done_at() { echo "time $1 $(($(date +%s) - began)) s"; }
  times=$(mktemp)
  took() { printf '%s\t%s\n' "$1" $(($(date +%s) - $2)) >>"$times"; }
  timed() (
    step=$1 since=$(date +%s); shift
    code=0
    "$@" || code=$?
    took "$step" "$since"; exit $code
  )
  kept() {
    code=$?
    if [ -s "$times" ]; then
      jq -Rcn --arg date "$(date +%Y-%m-%dT%H:%M:%S%z)" --arg commit "$(git -C "$lanes/gpu" rev-parse --short HEAD)" \
        --argjson shipped "$([ $code = 0 ] && echo true || echo false)" --argjson total $(($(date +%s) - began)) \
        '{$date, $commit, $shipped, $total, seconds: ([inputs | split("\t") | {(.[0]): (.[1] | tonumber)}] | add)}' \
        "$times" >>"$W/run/ship-times.jsonl" || echo "times not kept"
      echo "slowest steps:"
      sort -t "$(printf '\t')" -k2 -rn "$times" | head -3 | awk -F '\t' '{print "  " $1 " " $2 " s"}'
    fi
    rm -rf "$times" "$kit"
    exit $code
  }
  trap kept EXIT
  export NODE_COMPILE_CACHE="${TMPDIR:-/tmp}/ship-compiled"
  cd "$lanes/gpu"
  test -z "$(git status --porcelain)" || {
    echo "gpu has unsaved work"; exit 1
  }
  for lane in "$@"; do
    git merge -q --no-edit "$lane" || {
      echo "$lane does not merge: bring gpu into it first; gpu is as it was"
      git merge --abort; exit 1
    }
  done
  pnpm install --offline --frozen-lockfile >/dev/null
  npx depcruise src open live functions --config .dependency-cruiser.cjs --baseline --baseline-mode shrink-only >/dev/null 2>&1 || true
  node tools/ratchet.ts --shrink >/dev/null 2>&1 || true
  git diff --quiet || git commit -qam "chore(imports): shrink the list of known violations, because some are gone

  Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" >/dev/null 2>&1
  took prepared "$began"
  done_at prepared
  { timed types npx tsc --noEmit && done_at types; } &
  types=$!
  { timed tests node --test 'src/**/*.test.ts' 'open/**/*.test.ts' 'functions/**/*.test.ts' 'live/**/*.test.ts' >"${TMPDIR:-/tmp}/ship-tests.log" 2>&1 && done_at tests; } &
  tests=$!
  timed guard node tools/guard-comments.ts &
  guard=$!
  { timed imports mise run check:imports >"${TMPDIR:-/tmp}/ship-imports.log" 2>&1 && done_at imports; } &
  layers=$!
  browser_step() {
    log="${TMPDIR:-/tmp}/ship-$(echo "$1" | tr ' ' '-').log"
    case "$1" in
      city*) set -- "$1" uv run -q --with playwright --no-project python "$kit/cities.py" 8477 "${1#city }" ;;
      entrance) set -- "$1" env ONLY=entrance node tools/robot.ts http://127.0.0.1:8477/ ;;
      robot) set -- "$1" env ONLY=doors,menu,map node tools/robot.ts http://127.0.0.1:8477/ ;;
      memory*) set -- "$1" env ONLY="${1#memory }" node tools/memory.ts http://127.0.0.1:8477/ ;;
    esac
    name=$1; shift
    if timed "$name" "$@" >"$log" 2>&1; then done_at "$name"; else
      echo "failed: $name"
      tail -25 "$log"; return 1
    fi
  }
  queue() {
    missed=0
    for step in "$@"; do browser_step "$step" || missed=1; done; return $missed
  }
  (timed built npx vite build --logLevel error --outDir "$W/run/dist-try" --emptyOutDir && done_at built &&
    timed opens uv run --with playwright --no-project python "$kit/opens.py" http://localhost:8477 && done_at opens && {
      queue "memory walk" "city today" &
      one=$!
      queue "memory steps" "city old" "city euro" &
      two=$!
      queue robot "city solar" "city neon" &
      three=$!
      lost=0
      for line in $one $two $three; do wait $line || lost=1; done
      browser_step entrance || lost=1
      test $lost = 0
    }) &
  opens=$!
  bad=0
  wait $types || bad=1
  wait $tests || {
    grep -E '^✖' "${TMPDIR:-/tmp}/ship-tests.log" | sort -u || true
    bad=1
  }
  wait $guard || bad=1
  wait $layers || {
    grep -E "error|stale" "${TMPDIR:-/tmp}/ship-imports.log" || true
    bad=1
  }
  wait $opens || bad=1
  done_at "browser and all"
  for one in format lint unused mistakes decisions ci secrets ratchet; do
    timed "check:$one" mise run "check:$one" >"${TMPDIR:-/tmp}/ship-$one.log" 2>&1 &
    rest="${rest:-} $one:$!"
  done
  for one in $rest; do wait "${one#*:}" || {
    echo "check:${one%%:*} failed"
    tail -15 "${TMPDIR:-/tmp}/ship-${one%%:*}.log"
    bad=1
  }; done
  done_at "small checks"
  test $bad = 0 || {
    echo "not shipped"; exit 1
  }
  linking=$(date +%s)
  cd "$lanes/link"
  git merge -q --ff-only gpu
  pnpm install --offline --frozen-lockfile >/dev/null
  sh "$kit/local.sh"
  for lane in "$@"; do
    if [ -L "$lanes/$lane/node_modules" ]; then rm "$lanes/$lane/node_modules"; fi
    git -C "$lanes/gpu" worktree remove "$lanes/$lane" && git -C "$lanes/gpu" branch -d "$lane" || echo "lane $lane stays"
  done
  took link "$linking"
  done_at finished
  git log --oneline -1
}
{
  main "$@"
  exit
}
