# JS Voice Quiz — тренажёр вопросов для интервью с озвучкой

Веб-приложение для подготовки к собеседованиям: озвучивает вопросы и ответы на русском и английском, ведёт список вопросов по трекам и сохраняет ваш прогресс.

## Что внутри

- **245 вопросов** по пяти трекам: JavaScript (44), TypeScript (22), Playwright (118), Cucumber (12), Тестирование (49).
- **Озвучка RU/EN** через Web Speech API — работает в браузере.
- **Режим интервью** — вопросы звучат по очереди с настраиваемой паузой для ответа.
- **Фильтры** по треку, уровню (junior/middle/senior) и языку.
- **Прогресс** — отметки «пройден» сохраняются в базе и привязаны к аккаунту.

## Быстрый старт (локально, весь стек в Docker)

```bash
sh docker/generate-keys.sh      # создаёт .env со случайными ключами
docker compose up --build       # Postgres + API + вход + приложение
```

Затем откройте http://localhost:8000

Подробности — в `DOCKER.md`.

## Запуск только фронтенда (под облачный Supabase)

```bash
npm install
npm run dev
```

Нужен файл `.env.local` с переменными:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

## Структура

```
app/            интерфейс: экран входа, список вопросов, режим интервью
app/lib/        связь с базой (регистрация, вход, вопросы, прогресс)
db/init/        SQL: схема, RLS-политики и полный каталог вопросов
docker/         генерация ключей и конфиг шлюза nginx
docker-compose.yml, Dockerfile   локальный стек из пяти сервисов
```

## Тесты

E2E на Playwright и BDD на Cucumber — с моками бэкенда и озвучки, запускаются без настройки Supabase:

Нужен Node.js 22+ (требование Cucumber 13):

```bash
npm ci
npx playwright install chromium
npm test            # E2E + BDD; по отдельности: npm run test:e2e и npm run test:bdd
```

Подробности — в `TESTING.md`. В GitHub Actions (`.github/workflows/ci.yml`) прогоняются сборка, типы и оба набора тестов.

## Технологии

Next.js, React, TypeScript, Tailwind CSS, Supabase (Postgres + Auth), Docker (Postgres, PostgREST, GoTrue, nginx).
