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
      lang = '';
      rate = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
    // В Chromium window.speechSynthesis — getter без setter: переопределяем через defineProperty.
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: FakeUtterance,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        speak(u: { onend?: (() => void) | null }) { setTimeout(() => u.onend?.(), 0); },
        cancel() {}, getVoices() { return []; },
        addEventListener() {}, removeEventListener() {},
      },
      configurable: true,
      writable: true,
    });
  });
}
