#!/bin/bash
# Собрать пробу людей и выложить: https://andrey-volchkov.github.io/derevnya-n/lyudi/
#   bash персонажи/publish.sh "что изменилось"
# Меняется только папка lyudi в git-ветке gh-pages. Главную страницу, derevnya, zhivopis и zvuk скрипт не трогает.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-lyudi}; NAME=lyudi
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -q --detach "$SITE" origin/gh-pages
git -C "$SITE" checkout -q --detach origin/gh-pages
[ -e node_modules ] || npm ci
# Двора в git-ветке кода нет: на чистой копии берём его со страницы деревни, людей с прошлой выкладки. Менялся prep/, значит, сначала пересобрать lyudi.bin и lyudi.jpg, а для 1800 и 1812 годов lyudi-1800.* и lyudi-1812.* (README).
mkdir -p public/data; for f in 1898.bin 1898-near.jpg 1898-far.jpg postroiki.json trees.bin brush.png daub.png; do [ -s "public/data/$f" ] || cp "$SITE/derevnya/data/$f" public/data/; done
for f in lyudi.bin lyudi.jpg lyudi-1800.bin lyudi-1800.jpg lyudi-1812.bin lyudi-1812.jpg; do [ -s "public/data/$f" ] || cp "$SITE/$NAME/data/$f" public/data/; done
npx vite build
rm -rf "${SITE:?}/$NAME"; mkdir -p "$SITE/$NAME"; cp -r dist/. "$SITE/$NAME/"
git -C "$SITE" add -A "$NAME"
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Проба людей: новая сборка}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdsvxgMBNRoPcEX58JQm')"
git -C "$SITE" show --stat --format=%h HEAD | tail -1
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
