import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests against a deployed app (staging), run by deploy.yml after each
 * deploy. No local server and no seeding: the app and its data are real.
 *
 *   SMOKE_URL SMOKE_EMAIL SMOKE_PASSWORD SMOKE_ASSIGNMENT_PATH npx playwright test -c playwright.smoke.config.ts
 */
export default defineConfig({
    testDir: 'tests/Smoke',
    retries: 1,
    reporter: process.env.CI ? [['github'], ['list']] : 'list',
    use: {
        baseURL: process.env.SMOKE_URL,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        ...devices['Desktop Chrome'],
    },
});
