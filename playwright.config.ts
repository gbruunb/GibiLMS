import { defineConfig, devices } from '@playwright/test';
import { e2eEnv } from './tests/Browser/e2e-env';

/**
 * Browser tests for behaviour unit tests cannot see: cursors, toasts, dropdown
 * heights, theme switching and error pages. Run `npm run build` first.
 *
 * The app runs on its own database (tests/Browser/e2e-env.ts), seeded fresh
 * by the global setup, never on the dev or UAT one.
 */
export default defineConfig({
    testDir: 'tests/Browser',
    globalSetup: './tests/Browser/global-setup.ts',
    fullyParallel: true,
    // Two browsers at a time: the app server, Postgres and the browsers share
    // one machine, and more workers made slow pages miss their timeouts.
    workers: 2,
    expect: { timeout: 10_000 },
    // CI: one retry; a test that passes only on the retry is "flaky" and is
    // listed on its own in the run summary (scripts/flaky-report.mjs), to be
    // fixed within a week (docs/testing.md section 7).
    retries: process.env.CI ? 1 : 0,
    reporter: process.env.CI
        ? [
              ['github'],
              ['html', { open: 'never' }],
              ['json', { outputFile: 'playwright-report/report.json' }],
          ]
        : 'list',
    use: {
        baseURL: 'http://127.0.0.1:8123',
        // Kept only for tests that fail (test-results/), so a passing run
        // leaves nothing behind. Specs that upload large files turn the trace
        // off: it would hold every byte (tests/Browser/submissions.spec.ts).
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
    },
    projects: [
        { name: 'setup', testMatch: /auth\.setup\.ts/ },
        // The two widths of the layout rules (CLAUDE.md, docs/design-system.md).
        {
            name: 'desktop',
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 1280, height: 800 },
            },
            dependencies: ['setup'],
        },
        {
            name: 'mobile',
            // Chrome at phone width, not an emulated phone: the tests also
            // check hover and cursors, which touch emulation turns off.
            use: {
                ...devices['Desktop Chrome'],
                viewport: { width: 390, height: 844 },
            },
            dependencies: ['setup'],
        },
    ],
    webServer: {
        // The same server `artisan serve` starts, run directly so that:
        // - it gets several workers (one queues every request behind a 20 MB
        //   upload and other tests time out), and Playwright can stop them all,
        //   which it cannot through `artisan serve`;
        // - the variables in e2eEnv reach it as they are.
        command:
            'php -q -S 127.0.0.1:8123 ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php',
        cwd: 'public',
        url: 'http://127.0.0.1:8123/up',
        env: { ...e2eEnv, PHP_CLI_SERVER_WORKERS: '4' },
        // Never reuse a server already on the port: it may be on the UAT database.
        reuseExistingServer: false,
    },
});
