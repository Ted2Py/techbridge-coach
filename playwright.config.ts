import { defineConfig } from '@playwright/test';

// Uses the locally installed Google Chrome (no browser download). Tests run against a PRODUCTION build in sample (fixture) mode.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3100', channel: 'chrome', headless: true, trace: 'off', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run build && npx next start -p 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: false,
    timeout: 180_000,
    env: { VISION_PROVIDER: 'fixture', ALLOW_UNVERIFIED_STEPS: 'true' },
  },
});
