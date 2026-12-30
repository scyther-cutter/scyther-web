import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  workers: 2,
  timeout: 120_000,
  reporter: 'list',
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:5173',
    channel: 'chromium',
    locale: 'pt-BR',
    trace: 'retain-on-failure',
  },
});
