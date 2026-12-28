// Fails when UI copy contains emoji, em/en dashes or middle dots (to-do: Definition of Done),
// or when markup uses a line height that clips stacked Thai marks, a gradient,
// or the browser's own confirm/alert/prompt boxes.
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
    // Reads as filler; lay the parts out (gap, chips, lines) instead.
    { name: 'middle dot', pattern: /·/ },
    // มั่น and similar stack two marks above the consonant; these cut them off.
    {
        name: 'tight line height (clips Thai)',
        pattern: /\bleading-(none|tight|snug)\b/,
        only: /\.tsx$/,
    },
    // Design system: flat colors only.
    {
        name: 'gradient',
        pattern: /\bbg-(linear|radial|conic|gradient)-|linear-gradient\(/,
        only: /\.tsx$/,
    },
    // Label + control goes through <Field> (top-aligned, full-width selects).
    // A hand-made stack drifts when the field next to it grows (CLAUDE.md).
    {
        name: 'hand-made field (use <Field>)',
        pattern: /<div\s+className="grid gap-[\d.]+"\s*>\s*<Label\b/,
        only: /\.tsx$/,
        multiline: true,
    },
    // A coloured stripe down one side of a card reads as filler (UAT feedback).
    // Show state with a badge or the card's own background instead.
    {
        name: 'side stripe (use a badge)',
        // A thick side border with its own colour (a grey timeline line is fine).
        pattern:
            /\bborder-[lr]-(?:\[\d+px\]|[2-8])(?![\w-]).*\bborder-[lr]-(?![\d[])[a-z]/,
        only: /\.tsx$/,
    },
    // On-screen dialogs only: use ask() from lib/ask.ts.
    {
        name: 'browser dialog (use ask())',
        pattern: /\bwindow\.(confirm|alert|prompt)\(/,
        only: /\.tsx$/,
    },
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
    const text = readFileSync(file, 'utf8');

    // Rules that span lines run on the whole file.
    for (const rule of RULES.filter((r) => r.multiline)) {
        if (rule.only && !rule.only.test(file)) continue;
        if (file.includes('/ui/') || file.includes('design-system')) continue;
        for (const match of text.matchAll(new RegExp(rule.pattern, 'g'))) {
            const line = text.slice(0, match.index).split('\n').length;
            problems.push(`${file}:${line} ${rule.name}`);
        }
    }

    text.split('\n').forEach((line, index) => {
        for (const rule of RULES) {
            if (rule.multiline) continue;
            if (rule.only && !rule.only.test(file)) continue;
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
