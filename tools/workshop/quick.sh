#!/bin/sh
# What is committed on lead goes live when types, every test and one opened page are fine. The very build that was opened is what goes live.
HERE=$(cd "$(dirname "$0")" && pwd) || exit 1
W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
cd "$W" || exit 1
L=${TMPDIR:-/tmp}/quick
mkdir -p "$L"
rm -f "$L"/ok-*
[ -z "$(git -C lanes/lead status --porcelain)" ] || {
  echo "not committed"; exit 1
}
(cd lanes/lead && npx tsc --noEmit >"$L/tsc" 2>&1 && touch "$L/ok-tsc") &
(cd lanes/lead && node --test 'src/**/*.test.ts' >"$L/test" 2>&1 && touch "$L/ok-test") &
(
  cd lanes/lead && npx vite build --logLevel error --outDir "$W/dist-next" --emptyOutDir >"$L/build" 2>&1 || exit
  while lsof -nP -tiTCP:8358 -sTCP:LISTEN >/dev/null; do sleep 0.2; done
  (PORT=8358 BACK=http://127.0.0.1:8318 timeout 60 npx vite preview --bypass-lock --outDir "$W/dist-next" >/dev/null 2>&1 &)
  until curl -s -o /dev/null http://127.0.0.1:8358/; do sleep 0.1; done
  uv run --no-project --offline --python 3.13 --with playwright==1.66.1 python -I "$HERE/smoke.py" "${1:-today}" >"$L/smoke" 2>&1 && touch "$L/ok-smoke"
) &
wait
cat "$L/smoke"
for k in tsc test smoke; do [ -e "$L/ok-$k" ] || {
  echo "NOT LIVE: $k"
  grep -E '^✖|error' "$L/$k" | head
  tail -5 "$L/build"; exit 1
}; done
git -C web tag -f before >/dev/null
mkdir -p dist-before
rsync -a --delete web/dist/ dist-before/
git -C web merge --ff-only lead | tail -1
rsync -a --exclude index.html dist-next/ web/dist/ && rsync -a dist-next/index.html web/dist/
find web/dist/assets -type f -mmin +360 -delete
echo "live: $(git -C web log --oneline -1)"
