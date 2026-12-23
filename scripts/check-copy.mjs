// Fails when UI copy contains emoji or em/en dashes (to-do: Definition of Done).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['resources/js', 'resources/views', 'lang'];
const SKIP = [
    'resources/js/actions',
    'resources/js/routes',
    'resources/js/wayfinder',
];
const EXTENSIONS = /\.(tsx?|php|json)$/;
const RULES = [
    { name: 'emoji', pattern: /\p{Extended_Pictographic}/u },
    { name: 'em/en dash', pattern: /[–—]/ },
];

const files = [];
const walk = (dir) => {
    let entries;
    try {
        entries = readdirSync(dir);
    } catch {
        return;
    }
    for (const entry of entries) {
        const path = join(dir, entry);
        if (SKIP.some((skip) => path.startsWith(skip))) continue;
        if (statSync(path).isDirectory()) walk(path);
        else if (EXTENSIONS.test(path)) files.push(path);
    }
};
ROOTS.forEach(walk);

const problems = [];
for (const file of files) {
    readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
            for (const rule of RULES) {
                if (rule.pattern.test(line)) {
                    problems.push(
                        `${file}:${index + 1} ${rule.name}: ${line.trim().slice(0, 100)}`,
                    );
                }
            }
        });
}

if (problems.length) {
    console.error(
        `Copy check failed (${problems.length}):\n${problems.join('\n')}`,
    );
    process.exit(1);
}
console.log(`Copy check passed (${files.length} files).`);
