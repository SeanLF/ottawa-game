#!/bin/bash
# push.sh: brings main up to gpu and pushes it to GitHub without the review hook, after a look at EVERY new commit (text and message, not only the sum) for private links, network addresses and secrets. CHECK=1 only looks
main() {
  set -o pipefail
  repo=$(git -C "$(dirname "$0")" worktree list --porcelain | sed -n '1s/^worktree //p')
  cd "$repo" || exit 1
  [ "${CHECK:-}" ] || git merge -q --ff-only gpu || exit 1
  new=$(mktemp)
  F="$(git rev-parse --path-format=absolute --git-common-dir)/claude-review-force"
  trap 'rm -f "$new" "$F"' EXIT
  range=origin/main..main
  [ "${CHECK:-}" ] && range=${RANGE:-$range}
  how=(--text --diff-merges=first-parent)
  { git log --format='%B' "$range" | sed 's/^/+/' && git log -p "${how[@]}" --format='commit %h' "$range" && git diff --text "$range" --; } >"$new" || {
    echo "STOP: the new commits cannot be read"
    exit 1
  }
  LC_ALL=C grep -aE '^\+|^commit ' "$new" | LC_ALL=C grep -anEi '192\.168\.|(^|[^0-9.])10\.[0-9]+\.[0-9]+\.[0-9]+|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]+\.[0-9]+|(^|[^0-9.])100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.[0-9]+\.[0-9]+|\.ts\.net|/Users/[a-z]|(secret|password|token)["'"'"' ]*[:=]["'"'"' ]*[A-Za-z0-9_/+-]{12,}' | cut -c1-200
  [ "${PIPESTATUS[1]}" = 1 ] || {
    echo "STOP: look at these lines first"
    exit 1
  }
  gitleaks git . --log-opts="${how[*]} $range" --no-banner --redact --exit-code 1 >/dev/null 2>&1 || {
    echo "STOP: gitleaks found something or did not run"
    exit 1
  }
  [ "${CHECK:-}" ] && {
    echo clean
    exit 0
  }
  touch "$F"
  git push origin main 2>&1 | tail -1
}
{
  main "$@"
  exit
}
