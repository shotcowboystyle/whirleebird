import { defineConfig, devices } from '@playwright/test';

// Tests run against the built site, so they also cover CSS order and the final URLs.
const baseURL = process.env.BASE_URL ?? 'http://localhost:4321';

export default defineConfig({
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  // Paths resolve from this file; keep artifacts at the repo root.
  outputDir: '../test-results',
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Headless Chromium draws WebGL on the CPU (about 4 fps here); Macs can use the GPU instead.
        launchOptions: { args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [] },
      },
    },
  ],
  reporter: [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]],
  retries: process.env.CI ? 2 : 0,
  testDir: '../tests',
  // CI has no GPU, so simulated flights play out several times slower there.
  timeout: process.env.CI ? 120_000 : 30_000,
  use: { baseURL, trace: 'on-first-retry' },
  webServer: {
    command: 'pnpm run build && pnpm run preview',
    // Astro moves the server to the background when an AI agent runs it; Playwright needs it in the foreground.
    env: { ASTRO_PREVIEW_BACKGROUND: '0' },
    reuseExistingServer: !process.env.CI,
    url: baseURL,
  },
  // Every page renders WebGL, so one worker per core would starve them all.
  workers: process.env.CI ? 1 : 4,
});
