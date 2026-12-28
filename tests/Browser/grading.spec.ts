import { expect, test } from './support/fixtures';
import { seed } from './support/seed';

// Seeded data: four students submitted "แบบฝึกหัดที่ 1" in Sec 1; teacher@ grades them.
test.use({ role: 'teacher' });

test('pressing Enter in the score saves and opens the next student (ux-review task 4)', async ({
    page,
    gradingPage,
}, testInfo) => {
    test.skip(
        testInfo.project.name === 'mobile',
        'Same page on mobile; one run is enough.',
    );

    // Start from the first student waiting for a grade, so a next student exists.
    await gradingPage.goto(seed.exercise1);
    await gradingPage.filter(/รอตรวจ/);
    await gradingPage.openFirst();
    const first = page.url();

    await gradingPage.score.fill('8');
    await gradingPage.score.press('Enter');

    await expect(page).not.toHaveURL(first);
    await expect(page).toHaveURL(/\/submissions\/\d+\/grade$/);
    await expect(page.locator('[data-sonner-toast]')).toContainText(
        'บันทึกคะแนนร่างแล้ว',
    );
});
