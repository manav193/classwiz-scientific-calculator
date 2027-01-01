import { defineConfig, devices } from '@playwright/test';

// Ensure local Playwright webServer & browser bypass any system HTTP proxy for loopback
delete process.env.http_proxy;
delete process.env.https_proxy;
delete process.env.HTTP_PROXY;
delete process.env.HTTPS_PROXY;
process.env.NO_PROXY = '127.0.0.1,localhost';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  timeout: 30000,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:54173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: 'chrome',
      },
    },
  ],
  webServer: {
    command: 'node server.js',
    url: 'http://127.0.0.1:54173',
    env: { PORT: '54173' },
    reuseExistingServer: !process.env.CI,
  },
});
