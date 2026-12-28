import { execFileSync } from 'node:child_process';
import { e2eEnv } from '../e2e-env';

/**
 * Runs an artisan command against the E2E database, never another one: for
 * what a browser cannot do, such as moving a deadline into the past or running
 * the scheduler the way the server does every minute.
 */
export function artisan(...args: string[]): string {
    return execFileSync('php', ['artisan', ...args], {
        env: { ...process.env, ...e2eEnv },
        encoding: 'utf8',
    });
}

/** Runs PHP in the app (tinker) and returns what it echoes. */
export function tinker(code: string): string {
    return artisan('tinker', '--execute', code).trim();
}
