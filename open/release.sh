#!/bin/sh
# Puts dist-public online, waits until it is what people get, and lets every open page know. Build and pack first.
set -eu
cd "$(dirname "$0")/.."
SITE=${SITE:-https://bytown.pages.dev}
new=$(grep -oE 'assets/index-[^"]*\.js' dist-public/index.html | head -1)
build=$(echo "$new" | sed 's/^assets\/index-//; s/\.js$//')
WRANGLER_HIDE_BANNER=true npx --yes wrangler@4 pages deploy dist-public --project-name bytown --branch main --commit-message Ottawa --commit-dirty=true | grep -E 'Uploaded|complete'
for _ in $(seq 20); do
  # The live server may read the page from a place that still has the old one, so it is asked until it names the new build.
  if curl -s "$SITE/" | grep -q "$new" && curl -s -X POST "$SITE/released" | grep -qF "$build"; then echo "told: $build"; exit 0; fi
  sleep 2
done
echo "not online yet: $new" >&2; exit 1
