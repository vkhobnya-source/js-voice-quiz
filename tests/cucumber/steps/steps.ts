import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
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
