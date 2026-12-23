import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests for behaviour unit tests cannot see: cursors, toasts, dropdown
 * heights, theme switching and error pages. Run `npm run build` first.
 */
export default defineConfig({
    testDir: 'tests/Browser',
    fullyParallel: true,
    reporter: process.env.CI ? 'github' : 'list',
    use: {
        baseURL: 'http://127.0.0.1:8123',
        trace: 'retain-on-failure',
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
        {
            name: 'mobile',
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 360, height: 800 },
            },
        },
    ],
    webServer: {
        command: 'php artisan serve --port=8123',
        url: 'http://127.0.0.1:8123/up',
        reuseExistingServer: !process.env.CI,
    },
});
