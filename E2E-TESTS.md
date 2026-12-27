# Полный код тестового набора (Playwright TS + Cucumber)

> **Обновление (в GitHub-репозитории и локальной копии):** тестовые `.ts`-файлы уже распакованы
> в репозиторий (`playwright.config.ts`, `tests/...`), а `@playwright/test`, `@cucumber/cucumber` и `tsx`
> добавлены в `devDependencies` и `package.json`. Запуск — `npm test` (или `npm run test:e2e` / `npm run test:bdd`).
> Раздел ниже сохранён как справка для синхронизации с облачным проектом Coddy Build (где тестовые зависимости
> нельзя держать в `package.json`, иначе ломается облачное превью).
>
> По сравнению с исходными вставками ниже в реальные файлы внесены исправления, найденные при локальном прогоне:
> 1. `stubSpeech` переопределяет `window.speechSynthesis` через `Object.defineProperty` (в Chromium это getter без setter).
> 2. В `auth.spec.ts` `getByText('Voice Lab', { exact: true })` и `mockAuth(page, 'interview@example.com')`.
> 3. В `interview.spec.ts` кнопки интервью ищутся внутри модальной панели (`div.fixed.inset-0`), а не всей страницы.
> 4. В `cucumber.mjs` убран двойной `default` (`export default { default: ... }` не работает в ESM-профилях Cucumber).
> 5. В `steps.ts` `expect` импортируется из `@playwright/test`, а не из `@cucumber/cucumber`.
> 6. Тестовые env Supabase подставляются по умолчанию в `playwright.config.ts` и `support.ts`, а сервер для Cucumber
>    автоматически стартует/останавливается в `support.ts`.

## 0. Установка (локально)

```bash
npm i -D @playwright/test @cucumber/cucumber tsx
npx playwright install chromium
```

Добавьте в `package.json`:

```json
{
  "scripts": {
    "test:e2e": "playwright test --project=chromium",
    "test:e2e:ui": "playwright test --ui",
    "test:bdd": "cucumber-js -c cucumber.mjs",
    "test": "npm run test:e2e && npm run test:bdd"
  }
}
```

Исключите тесты из сборки Next (в `tsconfig.json`):

```json
"exclude": ["node_modules", "supabase", "tests", "playwright.config.ts"]
```

---

## 1. `playwright.config.ts`

```ts
import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    locale: 'ru-RU',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : { command: 'npm run dev', url: BASE_URL, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
```

---

## 2. `tests/support/mock-backend.ts`

```ts
import type { Page } from '@playwright/test';

export const SESSION_KEY = 'jsvoicelab.session';

export const SAMPLE_QUESTIONS = [
  { id: 'q-js', track: 'js', topic: 'Замыкания', level: 'junior',
    question_ru: 'Что такое замыкание?', question_en: 'What is a closure?',
    answer_ru: 'Функция, помнящая свою область видимости.', answer_en: 'A function that remembers its scope.', sort_order: 1 },
  { id: 'q-ts', track: 'ts', topic: 'Дженерики', level: 'middle',
    question_ru: 'Зачем нужны дженерики?', question_en: 'Why use generics?',
    answer_ru: 'Для типизации с сохранением конкретного типа.', answer_en: 'To type code while keeping the concrete type.', sort_order: 2 },
  { id: 'q-pw', track: 'playwright', topic: 'Локаторы', level: 'junior',
    question_ru: 'Почему getByRole лучше CSS-селектора?', question_en: 'Why is getByRole better than a CSS selector?',
    answer_ru: 'Он ближе к тому, как пользователь видит страницу.', answer_en: 'It mirrors how a user perceives the page.', sort_order: 3 },
  { id: 'q-cu', track: 'cucumber', topic: 'Gherkin', level: 'middle',
    question_ru: 'Что означают Given, When и Then?', question_en: 'What do Given, When and Then mean?',
    answer_ru: 'Контекст, действие и ожидаемый результат.', answer_en: 'Context, action and expected result.', sort_order: 4 },
];

export async function mockBackend(page: Page, doneIds: string[] = []) {
  await page.route('**/rest/v1/questions**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SAMPLE_QUESTIONS) }));

  await page.route('**/rest/v1/progress**', (route) => {
    if (route.request().method() === 'POST') {
      return route.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
    }
    return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify(doneIds.map((id) => ({ question_id: id }))) });
  });
}

export async function mockAuth(page: Page, email = 'tester@example.com') {
  await page.route('**/auth/v1/token**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ access_token: 'fake-access-token', refresh_token: 'fake-refresh-token',
        expires_in: 3600, user: { id: 'user-1', email } }) }));
  await page.route('**/auth/v1/logout**', (route) => route.fulfill({ status: 204, body: '' }));
}

export async function seedSession(page: Page, email = 'tester@example.com') {
  const session = { access_token: 'fake-access-token', refresh_token: 'fake-refresh-token',
    expires_at: Date.now() + 3_600_000, user: { id: 'user-1', email } };
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [SESSION_KEY, JSON.stringify(session)] as [string, string]);
}

export async function stubSpeech(page: Page) {
  await page.addInitScript(() => {
    class FakeUtterance {
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
    (window as any).SpeechSynthesisUtterance = FakeUtterance;
    (window as any).speechSynthesis = {
      speak(u: any) { setTimeout(() => u.onend?.(), 0); },
      cancel() {}, getVoices() { return []; },
      addEventListener() {}, removeEventListener() {},
    };
  });
}
```

---

## 3. `tests/e2e/questions.spec.ts`

```ts
import { test, expect } from '@playwright/test';
import { mockBackend, seedSession, stubSpeech } from '../support/mock-backend';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await seedSession(page);
  await mockBackend(page);
  await page.goto('/');
});

test('показывает все вопросы после входа', async ({ page }) => {
  await expect(page.locator('article')).toHaveCount(4);
  await expect(page.getByText('4 вопросов с озвучкой')).toBeVisible();
});

test('фильтр по теме оставляет только нужный трек', async ({ page }) => {
  await page.getByRole('button', { name: 'Playwright', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('article').first()).toContainText('Почему getByRole лучше');
});

test('фильтр по уровню junior оставляет только junior-вопросы', async ({ page }) => {
  await page.getByRole('button', { name: 'junior', exact: true }).click();
  await expect(page.locator('article')).toHaveCount(2);
});

test('можно раскрыть и снова скрыть ответ', async ({ page }) => {
  const card = page.locator('article').first();
  await card.getByRole('button', { name: 'Показать ответ' }).click();
  await expect(page.getByText('Функция, помнящая свою область видимости.')).toBeVisible();
  await card.getByRole('button', { name: 'Скрыть ответ' }).click();
  await expect(page.getByText('Функция, помнящая свою область видимости.')).toHaveCount(0);
});

test('переключение языка меняет текст вопроса', async ({ page }) => {
  await expect(page.getByText('Что такое замыкание?')).toBeVisible();
  await page.getByRole('button', { name: 'Eng', exact: true }).click();
  await expect(page.getByText('What is a closure?')).toBeVisible();
});

test('отметка «пройден» обновляет прогресс', async ({ page }) => {
  await expect(page.getByText('0 из 4 пройдено')).toBeVisible();
  await page.locator('article').first().getByRole('button', { name: 'Отметить пройденным' }).click();
  await expect(page.getByText('1 из 4 пройдено')).toBeVisible();
  await expect(page.locator('article').first().getByText('пройден')).toBeVisible();
});
```

---

## 4. `tests/e2e/interview.spec.ts`

```ts
import { test, expect } from '@playwright/test';
import { mockBackend, seedSession, stubSpeech } from '../support/mock-backend';

test.beforeEach(async ({ page }) => {
  await stubSpeech(page);
  await seedSession(page);
  await mockBackend(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Режим интервью/ }).click();
});

test('панель интервью открывается с настройками', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Режим интервью' })).toBeVisible();
  await expect(page.getByText('Пауза между вопросами')).toBeVisible();
  await expect(page.getByText('Читать ответ вслух после вопроса')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Начать' })).toBeVisible();
  await expect(page.getByText('Вопрос 1 из 4')).toBeVisible();
});

test('ползунок меняет длительность паузы', async ({ page }) => {
  await page.locator('input[type="range"]').fill('5');
  await expect(page.getByText('5 сек')).toBeVisible();
});

test('запуск интервью уходит в фазу ответа', async ({ page }) => {
  await page.locator('input[type="range"]').fill('3');
  await page.getByRole('button', { name: 'Начать' }).click();
  await expect(page.getByText('Пауза — отвечай вслух')).toBeVisible();
});

test('в интервью можно показать ответ и отметить вопрос', async ({ page }) => {
  await page.getByRole('button', { name: 'Показать ответ' }).click();
  await expect(page.getByText('Функция, помнящая свою область видимости.')).toBeVisible();
  await page.getByRole('button', { name: 'Пройдено' }).click();
  await expect(page.getByRole('button', { name: 'Снять отметку' })).toBeVisible();
});
```

---

## 5. `tests/e2e/auth.spec.ts`

```ts
import { test, expect } from '@playwright/test';
import { mockAuth, mockBackend, stubSpeech } from '../support/mock-backend';

test('без сессии показывается экран входа', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Слушай вопросы/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Войти', exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('you@example.com')).toBeVisible();
});

test('вход по email и паролю открывает приложение', async ({ page }) => {
  await stubSpeech(page); await mockAuth(page); await mockBackend(page);
  await page.goto('/');
  const notConfigured = await page.getByText('Бэкенд ещё не подключён').isVisible().catch(() => false);
  test.skip(notConfigured, 'Не заданы NEXT_PUBLIC_SUPABASE_* — пропускаем вход');
  await page.getByPlaceholder('you@example.com').fill('interview@example.com');
  await page.getByPlaceholder('минимум 6 символов').fill('secret123');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Voice Lab')).toBeVisible();
  await expect(page.getByText('interview@example.com')).toBeVisible();
  await expect(page.locator('article')).toHaveCount(4);
});

test('выход возвращает на экран входа', async ({ page }) => {
  await stubSpeech(page); await mockAuth(page); await mockBackend(page);
  await page.goto('/');
  const notConfigured = await page.getByText('Бэкенд ещё не подключён').isVisible().catch(() => false);
  test.skip(notConfigured, 'Не заданы NEXT_PUBLIC_SUPABASE_* — пропускаем вход');
  await page.getByPlaceholder('you@example.com').fill('interview@example.com');
  await page.getByPlaceholder('минимум 6 символов').fill('secret123');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Voice Lab')).toBeVisible();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await expect(page.getByRole('heading', { name: /Слушай вопросы/ })).toBeVisible();
});
```

---

## 6. `cucumber.mjs`

```js
export default {
  default: {
    paths: ['tests/cucumber/features/**/*.feature'],
    import: ['tests/cucumber/steps/**/*.ts'],
    requireModule: ['tsx'],
    format: ['progress-bar', 'summary'],
    parallel: 1,
    publishQuiet: true,
  },
};
```

---

## 7. `tests/cucumber/steps/support.ts`

```ts
import { Before, After, BeforeAll, AfterAll, setWorldConstructor, World } from '@cucumber/cucumber';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { mockBackend, mockAuth, stubSpeech } from '../../support/mock-backend';

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

const SESSION = {
  access_token: 'fake-access-token', refresh_token: 'fake-refresh-token',
  expires_at: Date.now() + 3_600_000, user: { id: 'user-1', email: 'tester@example.com' },
};

let browser: Browser;

export class AppWorld extends World {
  context!: BrowserContext;
  page!: Page;
}

setWorldConstructor(AppWorld);

BeforeAll(async () => { browser = await chromium.launch(); });
AfterAll(async () => { await browser?.close(); });

Before(async function (this: AppWorld, scenario) {
  this.context = await browser.newContext({ baseURL: BASE_URL, locale: 'ru-RU' });
  const tags = (scenario.pickle?.tags ?? []).map((t: { name: string }) => t.name);
  if (!tags.includes('@anonymous')) {
    await this.context.addInitScript(
      ([key, value]) => window.localStorage.setItem(key, value),
      ['jsvoicelab.session', JSON.stringify(SESSION)] as [string, string]);
  }
  this.page = await this.context.newPage();
  await stubSpeech(this.page);
  await mockAuth(this.page);
  await mockBackend(this.page);
});

After(async function (this: AppWorld) { await this.context?.close(); });
```

---

## 8. `tests/cucumber/steps/steps.ts`

```ts
import { Given, When, Then, expect } from '@cucumber/cucumber';
import type { AppWorld } from './support';

Given('I am signed in as {string}', function (this: AppWorld, _email: string) {});

When('I open the app', async function (this: AppWorld) {
  await this.page.goto('/');
  await this.page.waitForSelector('article, h1');
});

When('I filter by track {string}', async function (this: AppWorld, track: string) {
  await this.page.getByRole('button', { name: track, exact: true }).click();
});

When('I filter by level {string}', async function (this: AppWorld, level: string) {
  await this.page.getByRole('button', { name: level, exact: true }).click();
});

When('I reveal the answer of the first question', async function (this: AppWorld) {
  await this.page.locator('article').first().getByRole('button', { name: 'Показать ответ' }).click();
});

When('I switch the language to {string}', async function (this: AppWorld, lang: string) {
  await this.page.getByRole('button', { name: lang, exact: true }).click();
});

When('I mark the first question as done', async function (this: AppWorld) {
  await this.page.locator('article').first().getByRole('button', { name: 'Отметить пройденным' }).click();
});

When('I open the interview mode', async function (this: AppWorld) {
  await this.page.getByRole('button', { name: /Режим интервью/ }).click();
  await this.page.waitForSelector('text=Режим интервью');
});

When('I set the pause to {string} seconds', async function (this: AppWorld, seconds: string) {
  await this.page.locator('input[type="range"]').fill(seconds);
});

When('I start the interview', async function (this: AppWorld) {
  await this.page.getByRole('button', { name: 'Начать' }).click();
});

When('I mark the current interview question as done', async function (this: AppWorld) {
  await this.page.getByRole('button', { name: 'Пройдено' }).click();
});

Then('I see {string} question cards', async function (this: AppWorld, count: string) {
  await expect(this.page.locator('article')).toHaveCount(Number(count));
});

Then('I see the answer {string}', async function (this: AppWorld, text: string) {
  await expect(this.page.getByText(text)).toBeVisible();
});

Then('I see the text {string}', async function (this: AppWorld, text: string) {
  await expect(this.page.getByText(text).first()).toBeVisible();
});

Then('the progress shows {string}', async function (this: AppWorld, text: string) {
  await expect(this.page.getByText(text)).toBeVisible();
});
```

---

## Что эти тесты проверяют

- **Список вопросов:** загрузка, фильтры по теме и уровню, раскрытие/скрытие ответа, смена языка RU/EN, отметка «пройден» и обновление прогресса.
- **Вход:** экран авторизации без сессии, вход по email и паролю, выход.
- **Режим интервью:** открытие панели, ползунок паузы, запуск и переход в фазу ответа, показ ответа, отметка вопроса.
- **BDD-сценарии:** те же пути на Gherkin (файлы `tests/cucumber/features/*.feature` уже лежат в проекте).

## Оговорки

- Реальная озвучка **не проверяется** — синтез речи подменяется заглушкой, поэтому тесты не зависят от установленных голосов.
- Сценарии входа требуют, чтобы в сборке были заданы `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_ANON_KEY`; если их нет, тесты входа пропускаются, а не падают.
- Playwright сам поднимает `npm run dev` перед прогоном; если сервер уже запущен — задайте `E2E_NO_SERVER=1`.

---

## 4. GitHub Actions — автозапуск тестов в CI

Файл `.github/workflows/ci.yml` в проекте уже создан. Он гоняет сборочные проверки, Playwright и Cucumber
при каждом пуше и пул-реквесте. Вот его содержимое:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    name: Сборка и типы
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci || npm install
      - run: npx tsc --noEmit
      - run: npm run build

  e2e:
    name: Playwright (E2E)
    runs-on: ubuntu-latest
    needs: build
    env:
      NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.NEXT_PUBLIC_SUPABASE_URL }}
      NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci || npm install
      - run: npm i -D @playwright/test @cucumber/cucumber tsx
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --project=chromium
      - if: always()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: playwright-report/
          retention-days: 7

  bdd:
    name: Cucumber (BDD)
    runs-on: ubuntu-latest
    needs: build
    env:
      NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.NEXT_PUBLIC_SUPABASE_URL }}
      NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.NEXT_PUBLIC_SUPABASE_ANON_KEY }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci || npm install
      - run: npm i -D @playwright/test @cucumber/cucumber tsx
      - run: npx playwright install --with-deps chromium
      - run: npx cucumber-js -c cucumber.mjs
```

### Как включить

1. Залейте проект в GitHub (скрипт `push.sh` это делает).
2. В репозитории откройте **Settings → Secrets and variables → Actions → New repository secret**
   и добавьте `NEXT_PUBLIC_SUPABASE_URL` и `NEXT_PUBLIC_SUPABASE_ANON_KEY` (значения из вашего проекта Supabase).
   Если эти секреты не задать, шаги с тестами входа пропустят соответствующие сценарии, а не упадут.
3. Сделайте пуш в `main` — работа запустится автоматически. Отчёт Playwright сохраняется в
   артефакте `playwright-report` (скачивается со страницы запуска).

### Оговорки по CI

- Пакеты тестов ставятся прямо в пайплайне (`npm i -D ...`), потому что в этом репозитории их нельзя
  держать в `package.json` — облачная сборка превью не умеет устанавливать зависимости.
  После первого локального `npm i -D @playwright/test @cucumber/cucumber tsx` их можно зафиксировать в `package.json`.
- Шаг `npx tsc --noEmit` проверяет только приложение (папка `tests` исключена в `tsconfig.json`).
- Если тесты входа не нужны и секретов Supabase нет — удалите из workflow блоки `env:` и соответствующие
  сценарии, остальные тесты продолжат работать.
