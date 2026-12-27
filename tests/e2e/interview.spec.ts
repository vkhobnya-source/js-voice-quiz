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
  const panel = page.locator('div.fixed.inset-0');
  await panel.getByRole('button', { name: 'Показать ответ' }).click();
  await expect(panel.getByText('Функция, помнящая свою область видимости.')).toBeVisible();
  await panel.getByRole('button', { name: 'Пройдено' }).click();
  await expect(panel.getByRole('button', { name: 'Снять отметку' })).toBeVisible();
});
