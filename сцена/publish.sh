#!/bin/bash
# Собрать страницу и выложить в ветку gh-pages. Запуск: bash сцена/publish.sh "что изменилось"
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-pages}
npx vite build
git -C "$ROOT" fetch -q origin gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -f -B gh-pages "$SITE" origin/gh-pages
git -C "$SITE" merge -q --ff-only origin/gh-pages
find "$SITE" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$SITE/"; touch "$SITE/.nojekyll"
git -C "$SITE" add -A
git -C "$SITE" commit -q -m "${1:-Новая сборка сцены}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdsvWWVigxsNvRqzTHVV')"
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
