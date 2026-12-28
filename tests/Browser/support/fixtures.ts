import { test as base } from '@playwright/test';
import { AssignmentPage } from '../pages/assignment-page';
import { CoursePage } from '../pages/course-page';
import { GradingPage } from '../pages/grading-page';
import { LoginPage } from '../pages/login-page';
import { MyWorkPage } from '../pages/my-work-page';
import { QuizPage } from '../pages/quiz-page';
import { axeViolations } from './axe';
import { authFile } from './roles';
import type { Role } from './roles';

type Pages = {
    loginPage: LoginPage;
    myWorkPage: MyWorkPage;
    coursePage: CoursePage;
    assignmentPage: AssignmentPage;
    gradingPage: GradingPage;
    quizPage: QuizPage;
};

/**
 * `test.use({ role: 'teacher' })` opens every page of the file signed in as
 * that role, from the state auth.setup.ts saved, without a login per test.
 * No role: a guest.
 */
export const test = base.extend<Pages & { role: Role | null; axe: void }>({
    role: [null, { option: true }],
    // Every test ends with an accessibility check of the page it is on, so
    // each page the tests open is held to WCAG 2.2 AA (tests/Browser/a11y.spec.ts
    // covers the main pages on purpose).
    axe: [
        async ({ page }, use, info) => {
            await use();
            if (
                info.status !== info.expectedStatus ||
                page.isClosed() ||
                !page.url().startsWith('http')
            ) {
                return;
            }
            const violations = await axeViolations(page);
            if (violations.length > 0) {
                throw new Error(
                    `Accessibility (WCAG 2.2 AA) on ${page.url()}:\n${violations.join('\n')}`,
                );
            }
        },
        { auto: true },
    ],
    storageState: async ({ role, storageState }, use) => {
        await use(role ? authFile(role) : storageState);
    },
    loginPage: async ({ page }, use) => use(new LoginPage(page)),
    myWorkPage: async ({ page }, use) => use(new MyWorkPage(page)),
    coursePage: async ({ page }, use) => use(new CoursePage(page)),
    assignmentPage: async ({ page }, use) => use(new AssignmentPage(page)),
    gradingPage: async ({ page }, use) => use(new GradingPage(page)),
    quizPage: async ({ page }, use) => use(new QuizPage(page)),
});

export { expect } from '@playwright/test';

/**
 * Tests a pull request must pass (UAT level 1, docs/testing.md section 2).
 * PRs run only these; the full set runs every night (.github/workflows/tests.yml).
 */
export const critical = { tag: '@critical' };
