#!/bin/bash
# Выложить пробу звука: https://andrey-volchkov.github.io/derevnya-n/zvuk/
#   bash звук/publish.sh "что изменилось"
# Меняется только папка zvuk в git-ветке gh-pages. Остальные страницы скрипт не трогает.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-zvuk}; NAME=zvuk
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -q --detach "$SITE" origin/gh-pages
git -C "$SITE" checkout -q --detach origin/gh-pages
rm -rf "${SITE:?}/$NAME"; mkdir -p "$SITE/$NAME"; cp -r index.html stranicy.html plany.js style.css page.js zvuk.js muzyka.js 1898.json 1800.json 1812.json 1837.json 1861.json 1873.json 1886.json poezd.json istochniki.json ИСТОЧНИКИ.md sounds foto fonts "$SITE/$NAME/"
git -C "$SITE" add -A "$NAME"
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Проба звука: новая сборка}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdsvJKm6uhsJCVY6NkZM')"
git -C "$SITE" show --stat --format=%h HEAD | tail -1
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
