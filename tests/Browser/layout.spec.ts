import { critical, expect, test } from './support/fixtures';
import { layoutAudit } from './support/layout-audit';
import { authFile } from './support/roles';
import type { Role } from './support/roles';

/*
 * The layout check of CLAUDE.md for every main page of each role, at both
 * widths (the projects: 1280 and 390). `npm run layout:audit` runs this file.
 * A page added or changed in a UI change belongs in this list.
 */

const pages: Record<Role | 'guest', string[]> = {
    guest: ['/login', '/register', '/forgot-password'],
    teacher: [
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
    student: [
        '/my-work',
        '/u/test-u/courses',
        '/u/test-u/sections/1',
        '/u/test-u/assignments/1',
        '/u/test-u/publications/7/quiz',
        '/settings/profile',
        '/notifications',
    ],
    student1: [],
    student2: [],
    admin: ['/u/test-u/admin/members', '/u/test-u/admin/audit'],
    platform: ['/platform/institutions'],
};

for (const [role, paths] of Object.entries(pages)) {
    for (const path of paths) {
        test(
            `layout of ${path} as ${role}`,
            critical,
            async ({ browser }, info) => {
                const context = await browser.newContext({
                    storageState:
                        role === 'guest'
                            ? { cookies: [], origins: [] }
                            : authFile(role as Role),
                    viewport: info.project.use.viewport,
                });
                const page = await context.newPage();
                const response = await page.goto(path);
                expect(response?.status(), 'the page opens').toBeLessThan(400);
                await page.waitForLoadState('networkidle');

                expect(await page.evaluate(layoutAudit)).toEqual([]);
                await context.close();
            },
        );
    }
}
