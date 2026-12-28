import { expect, test } from './support/fixtures';
import { axeViolations } from './support/axe';
import { authFile } from './support/roles';
import type { Role } from './support/roles';

/*
 * The main pages of each role against WCAG 2.2 AA with axe, at both widths
 * (the projects). Every other test also ends with the same check on the page
 * it is on (support/fixtures.ts).
 */

const pages: [Role | null, string][] = [
    [null, '/login'],
    ['student', '/my-work'],
    ['student', '/u/test-u/sections/1'],
    ['student', '/u/test-u/assignments/3'],
    ['student', '/u/test-u/assignments/7'],
    ['student', '/search?q=แบบฝึกหัด'],
    ['student', '/settings/profile'],
    ['teacher', '/u/test-u/courses/1'],
    ['teacher', '/u/test-u/publications/1/grading'],
    ['teacher', '/u/test-u/submissions/4/grade'],
    ['teacher', '/u/test-u/courses/1/gradebook'],
    ['teacher', '/u/test-u/courses/1/materials/create'],
    ['teacher', '/u/test-u/assignments/1/edit'],
    ['teacher', '/u/test-u/quizzes/4/edit'],
    ['admin', '/u/test-u/admin/members'],
    ['admin', '/u/test-u/admin/audit'],
    ['platform', '/platform/institutions'],
];

for (const [role, path] of pages) {
    test(`${role ?? 'guest'} ${path} meets WCAG 2.2 AA`, async ({
        browser,
    }, info) => {
        const context = await browser.newContext({
            storageState: role ? authFile(role) : { cookies: [], origins: [] },
            viewport: info.project.use.viewport,
        });
        const page = await context.newPage();
        await page.goto(path);
        await page.waitForLoadState('networkidle');

        expect(await axeViolations(page)).toEqual([]);
        await context.close();
    });
}
