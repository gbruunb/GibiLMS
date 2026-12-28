import { expect, test } from './support/fixtures';
import { seed } from './support/seed';

/*
 * Every page object opens its page for the role that uses it, so a broken
 * selector or route shows here first, not in the middle of a long flow.
 */

test.describe('as a student', () => {
    test.use({ role: 'student' });

    test('my work, the course, an assignment and a quiz open', async ({
        myWorkPage,
        coursePage,
        assignmentPage,
        quizPage,
    }) => {
        await myWorkPage.goto();
        await expect(myWorkPage.heading).toBeVisible();

        await coursePage.goto();
        await expect(coursePage.heading).toContainText('การเขียนโปรแกรมเบื้องต้น');

        await assignmentPage.goto(seed.exercise2);
        await expect(assignmentPage.heading).toContainText('แบบฝึกหัดที่ 2');

        await quizPage.goto(seed.quiz1);
        await expect(quizPage.heading).toContainText('Quiz 1');
    });

    test('grading is not reachable', async ({ page, gradingPage }) => {
        await gradingPage.goto(seed.exercise1);
        await expect(page.getByRole('heading', { level: 1 })).not.toContainText(
            'แบบฝึกหัดที่ 1',
        );
    });
});

test.describe('as a teacher', () => {
    test.use({ role: 'teacher' });

    test('grading and the quiz overview open', async ({
        gradingPage,
        quizPage,
    }) => {
        await gradingPage.goto(seed.exercise1);
        await expect(gradingPage.heading).toContainText('แบบฝึกหัดที่ 1');
        await expect(gradingPage.rows.nth(1)).toBeVisible();

        await quizPage.gotoOverview(seed.quiz1);
        await expect(quizPage.heading).toContainText('Quiz 1');
    });
});

test('admin and platform roles are signed in', async ({ browser }) => {
    for (const role of ['admin', 'platform'] as const) {
        const context = await browser.newContext({
            storageState: `tests/Browser/.auth/${role}.json`,
        });
        const page = await context.newPage();
        await page.goto('/my-work');
        await expect(page).not.toHaveURL(/\/login/);
        await context.close();
    }
});

test('a guest is asked to sign in', async ({ page, loginPage }) => {
    await page.goto('/my-work');
    await loginPage.goto();
    await expect(loginPage.submit).toBeVisible();
});
