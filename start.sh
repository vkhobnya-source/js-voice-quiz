#!/usr/bin/env sh
# Проверяет Docker, генерирует ключи и поднимает весь стек одной командой.
set -e
cd "$(dirname "$0")"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker не установлен — установите Docker Desktop и повторите." >&2
  exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "Не найден Docker Compose v2 (команда 'docker compose')." >&2
  echo "Обновите Docker Desktop или установите плагин compose." >&2
  exit 1
fi

if [ ! -f .env ]; then
  echo "Файл .env не найден — генерирую ключи..."
  sh docker/generate-keys.sh
fi

echo "Собираю и поднимаю стек (первый запуск занимает несколько минут)..."
docker compose up --build
