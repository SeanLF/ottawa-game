#!/bin/sh
# Puts dist-public online, waits until it is what people get, and lets every open page know. Build and pack first.
set -eu
cd "$(dirname "$0")/.."
SITE=${SITE:-https://bytown.pages.dev}
new=$(grep -oE 'assets/index-[^"]*\.js' dist-public/index.html | head -1)
build=$(echo "$new" | sed 's/^assets\/index-//; s/\.js$//')
# Types, every test and one page opened in the engine of Safari: nothing goes online before all three are fine.
[ -z "$(git status --porcelain)" ] || { echo "not committed" >&2; exit 1; }
L=$(mktemp -d); PORT=8396
npx tsc --noEmit >"$L/tsc" 2>&1 && touch "$L/ok-tsc" &
node --test 'src/**/*.test.ts' 'open/*.test.ts' 'functions/*.test.ts' 'live/*.test.ts' >"$L/test" 2>&1 && touch "$L/ok-test" &
(node open/serve.ts $PORT >/dev/null 2>&1 & served=$!; uv run --no-project --offline --python 3.13 --with playwright==1.66.1 python -I open/smoke.py $PORT >"$L/smoke" 2>&1 && touch "$L/ok-smoke"; kill $served) &
wait
for k in tsc test smoke; do [ -e "$L/ok-$k" ] || { echo "NOT ONLINE: $k" >&2; grep -E '^✖|rror' "$L/$k" | head >&2; exit 1; }; done
cat "$L/smoke"
WRANGLER_HIDE_BANNER=true npx --yes wrangler@4 pages deploy dist-public --project-name bytown --branch main --commit-message Ottawa --commit-dirty=true | grep -E 'Uploaded|complete'
for _ in $(seq 20); do
  # The live server may read the page from a place that still has the old one, so it is asked until it names the new build.
  if curl -s "$SITE/" | grep -q "$new" && curl -s -X POST "$SITE/released" | grep -qF "$build"; then echo "told: $build"; exit 0; fi
  sleep 2
done
echo "not online yet: $new" >&2; exit 1
