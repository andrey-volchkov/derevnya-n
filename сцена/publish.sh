#!/bin/bash
# Собрать страницу и выложить в ветку gh-pages.
#   bash сцена/publish.sh "что изменилось"          главная страница
#   bash сцена/publish.sh "что изменилось" proba-1  проба рядом с ней, адрес .../derevnya-n/proba-1/
# Проба не трогает ни главную страницу, ни другие пробы.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-pages}; NAME=${2:-}
if [ -n "$NAME" ] && { [[ ! $NAME =~ ^[a-z0-9][a-z0-9-]*$ ]] || [ "$NAME" = assets ] || [ "$NAME" = data ]; }; then echo "Имя пробы: латинские буквы, цифры и дефис, кроме слов assets и data"; exit 1; fi
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -f -B gh-pages "$SITE" origin/gh-pages
git -C "$SITE" merge -q --ff-only origin/gh-pages
# Данных сцены (29 МБ) в ветке кода нет. На новой машине берём их из прошлой выкладки, чтобы не пересобирать.
[ -d node_modules ] || npm ci
[ -s public/data/izba.bin ] || { mkdir -p public/data; cp "$SITE"/data/* public/data/; }
npx vite build
TO="$SITE${NAME:+/$NAME}"; mkdir -p "$TO"; rm -rf "${TO:?}/assets" "${TO:?}/data" "${TO:?}/index.html"
cp -r dist/. "$TO/"; touch "$SITE/.nojekyll"
git -C "$SITE" add -A
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Новая сборка сцены}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01HitdsvWWVigxsNvRqzTHVV')"
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
