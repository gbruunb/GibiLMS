/**
 * What the app runs with under Playwright. These are process variables, so
 * they win over `.env` (and over the CI job's DB_DATABASE): browser tests
 * click buttons that change data and must never reach the dev or UAT database
 * (docs/testing.md section 6). Files stay on this machine and emails go to
 * the log, so R2 and real inboxes are never touched.
 */
export const e2eDatabase = process.env.E2E_DB_DATABASE ?? 'gibilms_e2e';

if (!e2eDatabase.endsWith('_e2e')) {
    throw new Error(
        `E2E_DB_DATABASE must end in _e2e (got "${e2eDatabase}"): the browser tests overwrite it.`,
    );
}

export const e2eEnv: Record<string, string> = {
    APP_ENV: 'local',
    DB_DATABASE: e2eDatabase,
    FILE_STORAGE: 'local',
    FASTUNB_API_KEY: '',
    R2_ACCESS_KEY_ID: '',
    R2_SECRET_ACCESS_KEY: '',
    CLOUDFLARE_API_TOKEN: '',
    QUEUE_CONNECTION: 'sync',
    MAIL_MAILER: 'log',
};
