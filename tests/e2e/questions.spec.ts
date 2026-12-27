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
