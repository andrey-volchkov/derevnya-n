#!/bin/bash
# Собрать черновик всей деревни и выложить рядом с главной страницей: https://andrey-volchkov.github.io/derevnya-n/derevnya/
#   bash деревня/publish.sh "что изменилось"
# Меняется только папка derevnya в git-ветке gh-pages. Главную страницу и zhivopis скрипт не трогает.
set -e
cd "$(dirname "$0")"; ROOT=$(git rev-parse --show-toplevel); SITE=${SITE:-/tmp/wt-derevnya}; NAME=derevnya
git -C "$ROOT" fetch -q origin +gh-pages:refs/remotes/origin/gh-pages
[ -e "$SITE/.git" ] || git -C "$ROOT" worktree add -q --detach "$SITE" origin/gh-pages
git -C "$SITE" checkout -q --detach origin/gh-pages
[ -e node_modules ] || npm ci
# Данных (15 МБ на год) в ветке кода нет. На чистой копии берём их из прошлой выкладки, чтобы не пересобирать.
[ -s public/data/1898.bin ] || { mkdir -p public/data; cp "$SITE/$NAME"/data/* public/data/; }
npx vite build
rm -rf "${SITE:?}/$NAME"; mkdir -p "$SITE/$NAME"; cp -r dist/. "$SITE/$NAME/"
# Из чего собрана выкладка: видно, какая git-ветка последней обновила сайт. С новой датой можно выложить ту же сборку ещё раз, если GitHub застрял
echo "$(git -C "$ROOT" branch --show-current) $(git -C "$ROOT" rev-parse --short HEAD) $(date -u +%FT%TZ)" > "$SITE/$NAME/sborka.txt"
git -C "$SITE" add -A "$NAME"
if git -C "$SITE" diff --cached --quiet; then echo "Изменений нет, выкладывать нечего"; exit 0; fi
git -C "$SITE" commit -q -m "${1:-Черновик деревни: новая сборка}" -m "$(printf 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_01Hitdsw7zwEBa9NNQJtfVx8')"
git -C "$SITE" show --stat --format=%h HEAD | tail -1
git -C "$SITE" push -q origin HEAD:gh-pages
git -C "$SITE" log --oneline -1
