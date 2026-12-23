// Lists translation keys used in code that lang/app/th.json (or Laravel-Lang's th.json) lacks.
// Usage: node scripts/i18n-keys.mjs [--json]  (exit 1 when keys are missing)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const roots = {
    'resources/js': /\bt\(\s*'((?:[^'\\]|\\.)+)'/g,
    app: /\b(?:__|trans_choice)\(\s*'((?:[^'\\]|\\.)+)'/g,
};
const skip = [
    'resources/js/actions',
    'resources/js/routes',
    'resources/js/wayfinder',
    'resources/js/components/ui',
];
const keys = new Set();

const walk = (dir, pattern) => {
    for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (skip.some((s) => path.startsWith(s))) continue;
        if (statSync(path).isDirectory()) walk(path, pattern);
        else if (/\.(tsx?|php)$/.test(path)) {
            for (const m of readFileSync(path, 'utf8').matchAll(pattern))
                keys.add(m[1].replace(/\\'/g, "'"));
        }
    }
};
for (const [dir, pattern] of Object.entries(roots)) walk(dir, pattern);

const known = {
    ...JSON.parse(readFileSync('lang/th.json', 'utf8')),
    ...JSON.parse(readFileSync('lang/app/th.json', 'utf8')),
};
const missing = [...keys]
    .filter((k) => !(k in known))
    .sort((a, b) => a.localeCompare(b));

if (process.argv.includes('--json')) {
    console.log(JSON.stringify(missing, null, 1));
} else {
    console.log(
        missing.length
            ? `Missing Thai translations (${missing.length}):\n${missing.join('\n')}`
            : `All ${keys.size} keys translated.`,
    );
}
process.exit(missing.length ? 1 : 0);
