import { defineConfig, devices } from '@playwright/test';

const browsers = process.env.CI ? ['chromium', 'firefox', 'webkit'] : ['chromium'];
const engine = { chromium: 'Desktop Chrome', firefox: 'Desktop Firefox', webkit: 'Desktop Safari' };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'on-first-retry' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
  // RNF06: 1280×800 e 390×844 em cada navegador.
  projects: browsers.flatMap((b) => [
    { name: `${b}-desktop`, use: { ...devices[engine[b]], viewport: { width: 1280, height: 800 } } },
    {
      name: `${b}-mobile`,
      use: { ...devices[engine[b]], viewport: { width: 390, height: 844 }, hasTouch: b !== 'firefox' },
    },
  ]),
});
