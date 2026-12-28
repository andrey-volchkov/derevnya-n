#!/bin/bash
# Проба «кино» (src/svet.js) отдельной страницей: https://andrey-volchkov.github.io/derevnya-n/kino/
#   bash деревня/publish-kino.sh "что изменилось"
# Меняется только папка kino в git-ветке gh-pages. Сама деревня (derevnya, publish.sh) и другие страницы остаются как есть.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-kino}; NAME=kino
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -q --detach "$SITE" origin/gh-pages
git -C "$SITE" checkout -q --detach origin/gh-pages
[ -e node_modules ] || npm ci
[ -s public/data/1898.bin ] || { mkdir -p public/data; cp "$SITE"/derevnya/data/* public/data/; }
npx vite build
rm -rf "${SITE:?}/$NAME"; mkdir -p "$SITE/$NAME"; cp -r dist/. "$SITE/$NAME/"
# проба стоит на одном годе: данные остальных лет ей не нужны
rm -f "$SITE/$NAME"/data/18[0-7]*  "$SITE/$NAME"/data/lyudi-18* "$SITE/$NAME"/data/postroiki-1873.json
echo "$(git -C "$ROOT" branch --show-current) $(git -C "$ROOT" rev-parse --short HEAD) $(date -u +%FT%TZ)" > "$SITE/$NAME/sborka.txt"
git -C "$SITE" add -A "$NAME"
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Проба «кино»: новая сборка}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdsywVVmASYszwfhypsa')"
git -C "$SITE" show --stat --format=%h HEAD | tail -1
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
