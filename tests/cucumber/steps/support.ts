import { Before, After, BeforeAll, AfterAll, setDefaultTimeout, setWorldConstructor, World } from '@cucumber/cucumber';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mockBackend, mockAuth, stubSpeech } from '../../support/mock-backend';

// Холодный старт next dev и первые запросы в CI могут занимать больше стандартных 5 секунд Cucumber.
setDefaultTimeout(60_000);

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

const TEST_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://localhost:54321',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'test-anon-key',
};

const SESSION = {
  access_token: 'fake-access-token', refresh_token: 'fake-refresh-token',
  expires_at: Date.now() + 3_600_000, user: { id: 'user-1', email: 'tester@example.com' },
};

let browser: Browser;
let serverProcess: ChildProcess | undefined;

async function isServerUp(): Promise<boolean> {
  try {
    const res = await fetch(BASE_URL);
    return res.ok || res.status < 500;
  } catch {
    return false;
  }
}

async function ensureServer(): Promise<void> {
  if (await isServerUp()) return;

  serverProcess = spawn('npm', ['run', 'dev'], {
    env: { ...process.env, ...TEST_ENV },
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  });

  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Next dev server exited early with code ${serverProcess.exitCode}`);
    }
    if (await isServerUp()) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Next dev server did not start at ${BASE_URL} within 120s`);
}

async function stopServer(): Promise<void> {
  if (!serverProcess || serverProcess.exitCode !== null) return;
  const pid = serverProcess.pid;
  await new Promise<void>((resolve) => {
    if (!pid) return resolve();
    serverProcess!.once('exit', () => resolve());
    try {
      if (process.platform === 'win32') process.kill(pid, 'SIGTERM');
      else process.kill(-pid, 'SIGTERM');
    } catch {
      return resolve();
    }
    setTimeout(() => {
      try {
        if (process.platform !== 'win32') process.kill(-pid, 'SIGKILL');
      } catch { /* уже завершился */ }
      resolve();
    }, 5000).unref();
  });
}

export class AppWorld extends World {
  context!: BrowserContext;
  page!: Page;
}

setWorldConstructor(AppWorld);

BeforeAll(async () => {
  await ensureServer();
  browser = await chromium.launch();
});
AfterAll(async () => {
  await browser?.close();
  await stopServer();
});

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
