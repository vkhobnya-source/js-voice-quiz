#!/usr/bin/env sh
# Упаковывает все файлы проекта в один архив для локальной установки.
set -e
cd "$(dirname "$0")"

OUT="js-interview-app.tar.gz"

FILES="app db docker docker-compose.yml Dockerfile .dockerignore DOCKER.md package.json postcss.config.mjs tsconfig.json export.sh start.sh"

tar -czf "$OUT" \
  --exclude=node_modules \
  --exclude=.next \
  --exclude=.env \
  --exclude="$OUT" \
  $FILES

echo "Готово: $OUT"
echo "Перенесите архив на нужную машину и распакуйте в пустую папку:"
echo "  mkdir js-interview-app && tar -xzf $OUT -C js-interview-app && cd js-interview-app"
echo "Затем запустите стек:"
echo "  sh start.sh"
