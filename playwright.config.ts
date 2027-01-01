import { defineConfig } from '@playwright/test';

const ci = !!process.env.CI;
const PORT = ci ? 4321 : 4320;

/** Testler derlenmiş siteye bakar: önce npm run build. Tarayıcı, bilgisayarda kurulu Chrome'dur. */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: ci ? 2 : 4,
  timeout: ci ? 240_000 : 45_000,
  expect: { timeout: ci ? 30_000 : 8_000 },
  reporter: ci ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    trace: 'retain-on-failure',
    // GitHub'ın makinesinde ekran kartı yok: WebGL işlemcide çizilir
    launchOptions: { args: ci ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : [] },
  },
  projects: [
    { name: 'masaustu', use: { viewport: { width: 1280, height: 720 } } },
    { name: 'telefon', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: false },
});
