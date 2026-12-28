import { execFileSync } from 'node:child_process';
import { e2eDatabase, e2eEnv } from './e2e-env';

/**
 * A fresh copy of the demo data in the E2E database before every run, so
 * tests start from the seeded accounts (docs/test.md section 0.4) whatever
 * the last run changed. The database is created on first use.
 */
export default function globalSetup(): void {
    const artisan = (args: string[], env: Record<string, string> = e2eEnv) =>
        execFileSync('php', ['artisan', ...args], {
            env: { ...process.env, ...env },
            stdio: 'inherit',
        });

    // Connect to the server's default database to create ours if missing.
    artisan(
        [
            'tinker',
            '--execute',
            `DB::table('pg_database')->where('datname', '${e2eDatabase}')->exists() || DB::statement('CREATE DATABASE "${e2eDatabase}"');`,
        ],
        { ...e2eEnv, DB_DATABASE: 'postgres' },
    );
    artisan(['migrate:fresh', '--seed', '--force']);
}
