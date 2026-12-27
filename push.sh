#!/bin/sh
# Заливает весь проект в ваш репозиторий GitHub.
# Запуск:  sh push.sh https://github.com/ВАШ-ЛОГИН/ВАШ-РЕПО.git

set -e

REPO="$1"

if [ -z "$REPO" ]; then
  echo "Укажите адрес репозитория, например:"
  echo "  sh push.sh https://github.com/ваш-логин/js-voice-quiz.git"
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "Git не установлен. Установите его: https://git-scm.com/downloads"
  exit 1
fi

# Инициализируем репозиторий, если его ещё нет
if [ ! -d .git ]; then
  git init
  git branch -M main
fi

git add -A

# Коммитим только если есть что коммитить
if git diff --cached --quiet; then
  echo "Нет изменений для коммита."
else
  git commit -m "Проект: тренажёр вопросов для интервью с озвучкой"
fi

# Настраиваем удалённый репозиторий
if git remote | grep -q origin; then
  git remote set-url origin "$REPO"
else
  git remote add origin "$REPO"
fi

git push -u origin main

echo ""
echo "Готово! Проект загружен в $REPO"
