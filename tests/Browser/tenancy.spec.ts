import type { Page } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { critical, expect, test } from './support/fixtures';
import { authFile } from './support/roles';
import { seed } from './support/seed';

/*
 * UAT group 3 (docs/test.md): several universities, who may open what, and
 * the error pages. Nothing here changes shared data.
 */

const notFound = (page: Page) =>
    expect(page.getByRole('heading', { level: 1 })).toHaveText('ไม่พบหน้านี้');
const forbidden = (page: Page) =>
    expect(page.getByRole('heading', { level: 1 })).toHaveText('ไม่มีสิทธิ์เปิดหน้านี้');

test.describe('student@ (in two universities)', () => {
    test.use({ role: 'student' });

    test(
        'UAT-TEN-01 switching university shows only its courses',
        critical,
        async ({ page }, info) => {
            test.skip(
                info.project.name === 'mobile',
                'The switcher is in the sidebar sheet on mobile.',
            );

            await page.goto('/my-work');
            const switcher = page.getByRole('button', { name: /2 มหาวิทยาลัย/ });
            await expect(switcher).toBeVisible();

            await switcher.click();
            await page
                .getByRole('menuitem', { name: 'Demo Institute of Technology' })
                .click();
            await expect(page).toHaveURL(/\/u\/demo-tech\//);

            await page
                .getByRole('link', { name: 'วิชา', exact: true })
                .first()
                .click();
            await expect(page.getByText('EN201').first()).toBeVisible();
            await expect(page.getByText('CS101')).toHaveCount(0);
        },
    );

    test(
        'UAT-TEN-02 my work lists both universities, nearest due date first',
        critical,
        async ({ page, myWorkPage }) => {
            await myWorkPage.goto();

            const todo = page.getByRole('tabpanel');
            const items = todo.getByRole('link');
            await expect(items.nth(0)).toContainText('Essay 1: Argument');
            await expect(items.nth(0)).toContainText(
                'Demo Institute of Technology',
            );
            await expect(items.nth(1)).toContainText('แบบฝึกหัดที่ 2: เงื่อนไข');
            await expect(items.nth(1)).toContainText('มหาวิทยาลัยทดสอบ');

            await page.getByRole('tab', { name: /ส่งแล้ว/ }).click();
            await expect(page.getByRole('tabpanel')).toContainText(
                'แบบฝึกหัดที่ 1: ตัวแปรและชนิดข้อมูล',
            );
        },
    );

    test(
        'UAT-TEN-05 staff and admin pages are not in the menu and answer 403',
        critical,
        async ({ page }, info) => {
            await page.goto('/my-work');
            if (info.project.name === 'desktop') {
                for (const item of ['การจัดการ', 'สมาชิก', 'บันทึกการใช้งาน']) {
                    await expect(
                        page.getByRole('link', { name: item }),
                    ).toHaveCount(0);
                }
            }

            for (const path of [
                '/u/test-u/courses/1/gradebook',
                '/u/test-u/admin/members',
                '/platform/institutions',
            ]) {
                const response = await page.goto(path);
                expect(response?.status()).toBe(403);
                await forbidden(page);
            }
        },
    );

    test(
        'UAT-TEN-03 the right link in the wrong university is 404',
        critical,
        async ({ page }) => {
            const response = await page.goto(
                `/u/test-u/assignments/${seed.essay1}`,
            );
            expect(response?.status()).toBe(404);
            await notFound(page);
        },
    );
});

test.describe('student1@ (only in มหาวิทยาลัยทดสอบ)', () => {
    test.use({ role: 'student1' });

    test(
        'UAT-TEN-03 another university is 404, without a glimpse of its data',
        critical,
        async ({ page }) => {
            const seen: string[] = [];
            page.on('response', async (r) => {
                if (r.request().resourceType() === 'document')
                    seen.push(await r.text());
            });

            for (const path of [
                '/u/demo-tech/courses',
                '/u/demo-tech/sections/1',
                `/u/demo-tech/assignments/${seed.essay1}`,
            ]) {
                const response = await page.goto(path);
                expect(response?.status()).toBe(404);
                await notFound(page);
            }
            expect(seen.join('')).not.toContain('Essay 1');
            expect(seen.join('')).not.toContain('EN201');
        },
    );
});

test.describe('student2@ (Sec 2)', () => {
    test.use({ role: 'student2' });

    test(
        'UAT-TEN-06 the Sec 1 copy of an assignment is 404; Sec 2 is due two days later',
        critical,
        async ({ page, assignmentPage, browser }) => {
            const response = await page.goto(
                `/u/test-u/assignments/${seed.exercise2}`,
            );
            expect(response?.status()).toBe(404);

            await assignmentPage.goto(seed.exercise2 + 1);
            await expect(assignmentPage.heading).toContainText('แบบฝึกหัดที่ 2');
            const sec2 = await page
                .locator('time')
                .first()
                .getAttribute('datetime');

            // Sec 1's due date, seen by a Sec 1 student. The seed sets dates
            // from the day it runs, so compare the two, not a fixed date.
            const other = await browser.newContext({
                storageState: authFile('student'),
            });
            const sec1Page = await other.newPage();
            await sec1Page.goto(`/u/test-u/assignments/${seed.exercise2}`);
            const sec1 = await sec1Page
                .locator('time')
                .first()
                .getAttribute('datetime');
            await other.close();

            const days = (Date.parse(sec2!) - Date.parse(sec1!)) / 86_400_000;
            expect(days).toBe(2);
        },
    );
});

test.describe('a guest', () => {
    test(
        'UAT-TEN-04 protected pages answer 401 and lead to sign-in',
        critical,
        async ({ page }) => {
            for (const path of [
                '/my-work',
                `/u/test-u/courses/${seed.course}`,
            ]) {
                const response = await page.goto(path);
                expect(response?.status()).toBe(401);
                await expect(page.locator('body')).not.toContainText(
                    'การเขียนโปรแกรมเบื้องต้น',
                );
            }

            await page
                .getByRole('link', { name: /เข้าสู่ระบบ/ })
                .first()
                .click();
            await expect(page).toHaveURL(/\/login$/);
        },
    );

    test(
        'UAT-UX-05 the 404 page leads a guest straight to sign-in',
        critical,
        async ({ page }) => {
            const response = await page.goto('/no-such-page');
            expect(response?.status()).toBe(404);
            await notFound(page);

            await page.getByRole('link', { name: 'กลับหน้าแรก' }).click();
            await expect(page).toHaveURL(/\/login$/);
        },
    );
});

test(
    'UAT-UX-04 language follows the account and survives a reload',
    critical,
    async ({ page }, info) => {
        test.skip(
            info.project.name === 'mobile',
            'The account menu is in the sidebar sheet on mobile.',
        );

        // Its own account: the choice is saved on the user and would leak into other tests.
        await new LoginPage(page).signIn('student20@gibilms.test');
        await page.waitForURL('**/my-work');

        const account = page
            .locator('[data-sidebar="footer"]')
            .getByRole('button');
        await account.click();
        await page.getByRole('menuitem', { name: 'English' }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            'My work',
        );

        await page.reload();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            'My work',
        );

        await account.click();
        await page.getByRole('menuitem', { name: 'ภาษาไทย' }).click();
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            'งานของฉัน',
        );
    },
);
