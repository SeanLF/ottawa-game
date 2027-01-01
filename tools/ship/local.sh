#!/bin/sh
set -e
main() {
  here=$(cd "$(dirname "$0")" && pwd)
  W=${OTTAWA_WORKSHOP:-$HOME/Developer/ottawa-workshop}
  cd "$W/lanes/link"
  [ $# -eq 0 ] || git checkout -q --detach "$1"
  npx vite build --logLevel error &
  game=$!
  npx vite build --config bare/vite.config.ts --logLevel error --emptyOutDir &
  bare=$!
  wait $game
  wait $bare
  rm -rf dist/bare && cp -R dist-bare/bare dist/
  rsync -a --ignore-existing dist-bare/ dist/
  python3 - "$W/trials" <<'P'
import sys
def put(path, tag):
    tag = "<style>#trials,#trials a{color:#fff}</style>" + tag
    t = open(path).read()
    assert t.count("</body>") == 1 or "</body>" not in t
    if 'id="trials"' not in t: t = t.replace("</body>", tag + "</body>") if "</body>" in t else t + tag
    open(path, "w").write(t)
look = 'style="position:fixed;left:50%;bottom:2px;z-index:99999;font:12px system-ui;padding:4px 10px;border-radius:8px;background:#000c;color:#fff;white-space:nowrap;transform:translateX(-50%)"'
ways = " · ".join(f'<a href="/bare/index.html?way={w}">{n}</a>' for w, n in (("game", "our shaders"), ("gl", "plain")))
put("dist/bare/market.html", f'<div id="trials" {look}><a href="/?style=nordic&x=352&y=705&look=2.6&hour=13&month=7">same spot, today</a> · <a href="/?style=today">game</a></div>')
put("dist/bare/index.html", f'<div id="trials" {look}>{ways} · <a href="/?style=today">game</a></div>')
page = sys.argv[1] + "/nordic/page/index.html"
t = open(page).read().replace('src="app.js"', 'src="/houses/app.js"'); open(page, "w").write(t)
put(page, f'<a id="trials" href="/" {look}>Back to the game</a>')
P
  python3 "$here/prune.py" dist --go
  rsync -a --delete dist/ ../edges/dist/
}
{
  main "$@"
  exit
}
