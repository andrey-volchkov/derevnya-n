#!/bin/bash
# Выложить «ожившую картину»: https://andrey-volchkov.github.io/derevnya-n/kartina/
#   bash картина/publish.sh "что изменилось"
# Меняется только папка kartina в git-ветке gh-pages. Сама картина (data) в ветке кода не лежит, собирает её prep/sobrat.py, звуки prep/zvuki.py.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-derevnya}; NAME=kartina
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -q --detach "$SITE" origin/gh-pages
git -C "$SITE" checkout -q --detach origin/gh-pages
[ -s data/kartina.bin ] || { mkdir -p data; cp -r "$SITE/$NAME"/data/. data/; }      # на чистой копии берём из прошлой выкладки
rm -rf "${SITE:?}/$NAME"; mkdir -p "$SITE/$NAME"; cp -r index.html style.css main.js kartina.js zvuk.js fonts data "$SITE/$NAME/"
git -C "$SITE" add -A "$NAME"
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Ожившая картина: новая сборка}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdsvWWVigxsNvRqzTHVV')"
git -C "$SITE" show --stat --format=%h HEAD | tail -1
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
