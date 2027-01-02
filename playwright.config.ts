import { defineConfig, devices } from '@playwright/test';

// Runs against the built page, so run `npm run build` first.
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: true,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    // BROWSER_CHANNEL=chrome uses an installed browser instead of downloading Playwright's.
    channel: process.env.BROWSER_CHANNEL,
    baseURL: 'http://localhost:4327',
    timezoneId: 'Asia/Karachi',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    // Downloads two more browsers, so only CI runs these by default.
    ...(process.env.CI
      ? [
          { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
          { name: 'iphone', use: { ...devices['iPhone 15'] } },
        ]
      : []),
  ],
  webServer: { command: 'npm run preview -- --port 4327 --strictPort', url: 'http://localhost:4327', reuseExistingServer: false },
});
