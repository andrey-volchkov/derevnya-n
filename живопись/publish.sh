#!/bin/bash
# Собрать живую пробу «живопись» и выложить рядом с главной страницей: https://andrey-volchkov.github.io/derevnya-n/zhivopis/
#   bash живопись/publish.sh "что изменилось"
# Меняется только папка zhivopis в git-ветке gh-pages, главную страницу и другие пробы скрипт не трогает.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-zhivopis}; NAME=zhivopis
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -q --detach "$SITE" origin/gh-pages
git -C "$SITE" checkout -q --detach origin/gh-pages
[ -e node_modules ] || npm ci
# данные двора берём из прошлой выкладки, мазки и людей из папки виды/
mkdir -p public/data; for f in izba.bin var.bin yard.bin small.bin plants.bin land.bin ground_near.jpg ground_mid.jpg ground_far.jpg; do [ -s "public/data/$f" ] || cp "$SITE/data/$f" public/data/; done
cp ../виды/data/{looks.bin,brush.png,daub.png} public/data/
npx vite build
rm -rf "${SITE:?}/$NAME"; mkdir -p "$SITE/$NAME"; cp -r dist/. "$SITE/$NAME/"
git -C "$SITE" add -A "$NAME"
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Живопись: новая сборка пробы}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdswkgZMVACPjRu5RRoD')"
git -C "$SITE" show --stat --format=%h HEAD | tail -1
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
