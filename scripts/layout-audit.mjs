// Layout audit: opens the app's pages in a real browser and measures the
// layout rules we keep breaking. Run after every UI change, fix, run again
// until it reports nothing (CLAUDE.md, "Layout check loop").
//
//   npm run layout:audit            (needs `composer run dev` and seeded data)
//   BASE_URL=http://localhost:8000 npm run layout:audit -- --only=teacher
//
// Checks, at desktop (1280) and phone (390) width:
//   1. field-row: form controls side by side in one grid row start at the
//      same height (a hint or error under one must not push the others).
//   2. page-overflow: no horizontal page scroll.
//   3. sticky-headers: the sidebar header and the top bar end at the same line.
//   4. thai-split: no line in a heading or dialog title starts with a Thai
//      character that cannot start a word (a word cut in two).
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:8000';
const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];

const ROLES = {
    teacher: {
        email: 'teacher@gibilms.test',
        pages: [
            '/my-work',
            '/u/test-u/courses',
            '/u/test-u/courses/1',
            '/u/test-u/courses/1/assignments/create',
            '/u/test-u/assignments/1/edit',
            '/u/test-u/assignments/3/edit',
            '/u/test-u/courses/1/quizzes/create',
            '/u/test-u/quizzes/4/edit',
            '/u/test-u/courses/1/materials/create',
            '/settings/security',
            '/u/test-u/sections/1',
            '/u/test-u/sections/1/members',
            '/u/test-u/publications/1/grading',
            '/u/test-u/submissions/1/grade',
            '/u/test-u/courses/1/gradebook',
            '/search?q=' + encodeURIComponent('แบบฝึก'),
            '/notifications',
            '/settings/profile',
            '/settings/notifications',
            '/settings/appearance',
        ],
    },
    student: {
        email: 'student@gibilms.test',
        pages: [
            '/my-work',
            '/u/test-u/courses',
            '/u/test-u/sections/1',
            '/u/test-u/assignments/1',
            '/u/test-u/publications/7/quiz',
            '/settings/profile',
            '/notifications',
        ],
    },
    admin: {
        email: 'admin@gibilms.test',
        pages: ['/u/test-u/admin/members', '/u/test-u/admin/audit'],
    },
    platform: {
        email: 'platform@gibilms.test',
        pages: ['/platform/institutions'],
    },
};

const GUEST_PAGES = ['/login', '/register', '/forgot-password'];

function audit() {
    const problems = [];
    const describe = (el) => {
        const label =
            el.querySelector('label')?.textContent?.trim() ||
            el.textContent.trim();
        return label.replace(/\s+/g, ' ').slice(0, 40);
    };
    // Seen by a person: not the 1px native <select> Radix hides for forms.
    const visible = (el) => {
        const r = el.getBoundingClientRect();
        return (
            r.width > 4 &&
            r.height > 4 &&
            getComputedStyle(el).visibility !== 'hidden' &&
            !el.closest('[aria-hidden=true]')
        );
    };
    const CONTROL =
        'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not(.sr-only), textarea, select, button[role=combobox], [data-slot=select-trigger]';

    // 1. field-row (and the same row with a long hint added under one field,
    // which is how a rubric note or an error message breaks a row)
    const fieldRows = [];
    for (const grid of document.querySelectorAll('*')) {
        const style = getComputedStyle(grid);
        if (
            style.display !== 'grid' ||
            style.gridTemplateColumns.split(' ').length < 2
        )
            continue;
        const rows = new Map();
        for (const cell of grid.children) {
            if (!visible(cell)) continue;
            // A field: a label and a control, not a whole column of the page.
            if (
                cell.getBoundingClientRect().height > 200 ||
                !cell.querySelector('label')
            )
                continue;
            const control = [...cell.querySelectorAll(CONTROL)].find(visible);
            if (!control) continue;
            const top = Math.round(cell.getBoundingClientRect().top);
            const key =
                [...rows.keys()].find((k) => Math.abs(k - top) <= 2) ?? top;
            rows.set(key, [...(rows.get(key) ?? []), { cell, control }]);
        }
        for (const cells of rows.values())
            if (cells.length >= 2) fieldRows.push(cells);
    }
    const misaligned = (cells) => {
        const tops = cells.map(
            ({ control }) => control.getBoundingClientRect().top,
        );
        return Math.max(...tops) - Math.min(...tops) > 2
            ? tops.map(Math.round)
            : null;
    };
    for (const cells of fieldRows) {
        const names = cells.map(({ cell }) => describe(cell)).join(' | ');
        const now = misaligned(cells);
        if (now) {
            problems.push(
                `field-row: controls in one row start at different heights (${names}) tops=${now.join(',')}`,
            );
            continue;
        }
        const probe = document.createElement('p');
        probe.textContent = 'ข้อความทดสอบยาวๆ ใต้ช่องนี้ '.repeat(8);
        cells[0].cell.appendChild(probe);
        const stressed = misaligned(cells);
        probe.remove();
        if (stressed) {
            problems.push(
                `field-row (with a hint under "${describe(cells[0].cell)}"): the other fields move (${names}) tops=${stressed.join(',')}`,
            );
        }
    }

    // 2. page-overflow
    if (
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1
    ) {
        problems.push(
            `page-overflow: page scrolls sideways (${document.documentElement.scrollWidth} > ${document.documentElement.clientWidth})`,
        );
    }

    // 3. sticky-headers
    const sidebarHeader = document.querySelector('[data-sidebar=header]');
    const topBar = document.querySelector('header.sticky');
    if (sidebarHeader && topBar && visible(sidebarHeader)) {
        const a = Math.round(sidebarHeader.getBoundingClientRect().bottom);
        const b = Math.round(topBar.getBoundingClientRect().bottom);
        if (a !== b)
            problems.push(
                `sticky-headers: sidebar header ends at ${a}, top bar at ${b}`,
            );
    }

    // 4. thai-split: a line starting with a vowel or tone mark that cannot begin a word
    // Thai vowels and tone marks that never begin a word (U+0E30-0E3A, 0E45, 0E47-0E4E).
    const cannotStart = (text) => {
        const code = text.charCodeAt(0);

        return (
            (code >= 0x0e30 && code <= 0x0e3a) ||
            code === 0x0e45 ||
            (code >= 0x0e47 && code <= 0x0e4e)
        );
    };
    for (const el of document.querySelectorAll(
        'h1, h2, h3, [role=alertdialog] h2, [role=dialog] h2',
    )) {
        if (!visible(el)) continue;
        const node = [...el.childNodes].find(
            (n) => n.nodeType === 3 && n.textContent.trim(),
        );
        if (!node) continue;
        const text = node.textContent;
        let lastTop = null;
        for (let i = 0; i < text.length; i++) {
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const top = Math.round(range.getBoundingClientRect().top);
            if (
                lastTop !== null &&
                top > lastTop + 4 &&
                cannotStart(text.slice(i))
            ) {
                problems.push(
                    `thai-split: "${text.trim().slice(0, 40)}" breaks inside a word at "${text.slice(i - 3, i + 3)}"`,
                );
                break;
            }
            lastTop = top;
        }
    }

    return problems;
}

async function login(page, email) {
    await page.goto(`${BASE}/login`);
    await page.fill('input[type=email]', email);
    await page.fill('input[type=password]', 'password');
    await page.click('button[type=submit]');
    await page.waitForURL(/my-work|platform|admin/, { timeout: 15000 });
}

const browser = await chromium.launch({
    channel: process.env.PW_CHANNEL ?? 'chrome',
});
const report = [];

async function check(context, path, width) {
    const page = await context.newPage();
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto(`${BASE}${path}`);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(400);
    const status = response?.status() ?? 0;
    const problems =
        status >= 400 ? [`http ${status}`] : await page.evaluate(audit);
    for (const p of problems) report.push(`${width}px ${path}: ${p}`);
    await page.close();
}

for (const width of [1280, 390]) {
    const guest = await browser.newContext();
    for (const path of GUEST_PAGES) await check(guest, path, width);
    await guest.close();

    for (const [role, { email, pages }] of Object.entries(ROLES)) {
        if (only && only !== role) continue;
        const context = await browser.newContext();
        const page = await context.newPage();
        await login(page, email);
        await page.close();
        for (const path of pages) await check(context, path, width);
        await context.close();
    }
}

await browser.close();

if (report.length) {
    console.log(report.join('\n'));
    console.log(`\n${report.length} layout problem(s).`);
    process.exit(1);
}

console.log('Layout audit: no problems.');
