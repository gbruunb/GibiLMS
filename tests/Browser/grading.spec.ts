import { expect, test } from '@playwright/test';

// Seeded data: four students submitted "แบบฝึกหัดที่ 1" in Sec 1; teacher@ grades them.

test('pressing Enter in the score saves and opens the next student (ux-review task 4)', async ({
    page,
}, testInfo) => {
    test.skip(
        testInfo.project.name === 'mobile',
        'Same page on mobile; one run is enough.',
    );

    await page.goto('/login');
    await page.getByLabel('อีเมล').fill('teacher@gibilms.test');
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill('password');
    await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
    await page.waitForURL('**/my-work');

    // Start from the first student waiting for a grade, so a next student exists.
    await page.goto('/u/test-u/publications/1/grading');
    await page.getByRole('radio', { name: /รอตรวจ/ }).click();
    await page.getByRole('row').nth(1).click();
    await page.waitForURL(/\/submissions\/\d+\/grade$/);
    const first = page.url();

    const score = page.getByRole('spinbutton').first();
    await score.fill('8');
    await score.press('Enter');

    await expect(page).not.toHaveURL(first);
    await expect(page).toHaveURL(/\/submissions\/\d+\/grade$/);
    await expect(page.locator('[data-sonner-toast]')).toContainText(
        'บันทึกคะแนนร่างแล้ว',
    );
});
