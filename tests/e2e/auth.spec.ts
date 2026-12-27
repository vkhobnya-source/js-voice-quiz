import { test, expect } from '@playwright/test';
import { mockAuth, mockBackend, stubSpeech } from '../support/mock-backend';

test('без сессии показывается экран входа', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Слушай вопросы/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Войти', exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('you@example.com')).toBeVisible();
});

test('вход по email и паролю открывает приложение', async ({ page }) => {
  await stubSpeech(page); await mockAuth(page, 'interview@example.com'); await mockBackend(page);
  await page.goto('/');
  const notConfigured = await page.getByText('Бэкенд ещё не подключён').isVisible().catch(() => false);
  test.skip(notConfigured, 'Не заданы NEXT_PUBLIC_SUPABASE_* — пропускаем вход');
  await page.getByPlaceholder('you@example.com').fill('interview@example.com');
  await page.getByPlaceholder('минимум 6 символов').fill('secret123');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Voice Lab', { exact: true })).toBeVisible();
  await expect(page.getByText('interview@example.com')).toBeVisible();
  await expect(page.locator('article')).toHaveCount(4);
});

test('выход возвращает на экран входа', async ({ page }) => {
  await stubSpeech(page); await mockAuth(page, 'interview@example.com'); await mockBackend(page);
  await page.goto('/');
  const notConfigured = await page.getByText('Бэкенд ещё не подключён').isVisible().catch(() => false);
  test.skip(notConfigured, 'Не заданы NEXT_PUBLIC_SUPABASE_* — пропускаем вход');
  await page.getByPlaceholder('you@example.com').fill('interview@example.com');
  await page.getByPlaceholder('минимум 6 символов').fill('secret123');
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page.getByText('Voice Lab', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await expect(page.getByRole('heading', { name: /Слушай вопросы/ })).toBeVisible();
});
