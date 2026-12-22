#!/usr/bin/env bash
# Builds the site and puts the result on the gh-pages branch, which GitHub Pages serves.
# Optional: PUBLISH_TRAILER is added to the end of the commit message.
set -euo pipefail
cd "$(dirname "$0")/.."
npm run build
test -s out/index.html && test -d out/events
touch out/.nojekyll
# A throwaway index keeps the working branch untouched.
index=$(mktemp -u); trap 'rm -f "$index"' EXIT
GIT_INDEX_FILE=$index git --work-tree=out add -A -f .
tree=$(GIT_INDEX_FILE=$index git write-tree)
parent=()
if git fetch -q origin gh-pages 2>/dev/null; then
  parent=(-p "$(git rev-parse FETCH_HEAD)")
  if [ "$(git rev-parse 'FETCH_HEAD^{tree}')" = "$tree" ]; then echo "Nothing new to publish"; exit 0; fi
fi
msg="Publish site from $(git rev-parse --short HEAD)"
[ -n "${PUBLISH_TRAILER:-}" ] && msg="$msg"$'\n\n'"$PUBLISH_TRAILER"
commit=$(printf '%s\n' "$msg" | git commit-tree "$tree" "${parent[@]}")
git push origin "$commit:refs/heads/gh-pages"
echo "Published $commit"
