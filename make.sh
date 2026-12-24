#!/bin/sh
cd /Users/sean/Developer/ottawa-3000/.work/splat/grow/page || exit 1
NODE_PATH=../../page/node_modules ../../page/node_modules/.bin/esbuild main.js --bundle --format=esm --minify --outfile=/Users/sean/Developer/ottawa-3000/.work/splat/grow/page/next.js --log-level=warning && mv next.js app.js && ls -la app.js | cut -c20-60
