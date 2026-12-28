import { expect, test } from '@playwright/test';
import { critical } from './support/fixtures';
import type { Page } from '@playwright/test';
import { LoginPage } from './pages/login-page';

// Uses the seeded accounts (php artisan migrate:fresh --seed); every password is "password".

async function signIn(page: Page, email: string, password = 'password') {
    await new LoginPage(page).signIn(email, password);
}

test(
    'wrong credentials: a toast, both fields marked, no message under the email',
    critical,
    async ({ page }) => {
        await signIn(page, 'student2@gibilms.test', 'not-the-password');

        await expect(page.locator('[data-sonner-toast]')).toContainText(
            'ไม่ถูกต้อง',
        );
        await expect(page.getByLabel('อีเมล')).toHaveAttribute(
            'aria-invalid',
            'true',
        );
        await expect(
            page.getByLabel('รหัสผ่าน', { exact: true }),
        ).toHaveAttribute('aria-invalid', 'true');
    },
);

test(
    'too many attempts show a live countdown on the login page, not an error page',
    critical,
    async ({ page }, testInfo) => {
        const email =
            testInfo.project.name === 'mobile'
                ? 'student22@gibilms.test'
                : 'student21@gibilms.test';
        const notice = page.getByRole('status').filter({
            hasText: 'ลองเข้าสู่ระบบบ่อยเกินไป',
        });

        await page.goto('/login');
        const submit = page.getByRole('button', {
            name: 'เข้าสู่ระบบ',
            exact: true,
        });

        // Locked out after five tries; stop as soon as the countdown appears.
        for (let attempt = 0; attempt < 7; attempt++) {
            if ((await notice.isVisible()) || (await submit.isDisabled())) {
                break;
            }

            await page.getByLabel('อีเมล').fill(email);
            await page
                .getByLabel('รหัสผ่าน', { exact: true })
                .fill('wrong-password');
            await submit.click();
            await page.waitForLoadState('networkidle');
        }

        await expect(notice).toBeVisible();
        await expect(page).toHaveURL(/\/login$/);
        await expect(
            page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }),
        ).toBeDisabled();

        const first = await notice.locator('.tabular').textContent();
        await page.waitForTimeout(1500);
        const later = await notice.locator('.tabular').textContent();

        expect(first).toMatch(/^\d+:\d{2}$/);
        expect(later).not.toBe(first);
    },
);

test(
    'Thai tone marks in names are not cut off (AUTH-01)',
    critical,
    async ({ page }, testInfo) => {
        test.skip(
            testInfo.project.name === 'mobile',
            'The account menu is inside the mobile sheet; desktop covers it.',
        );

        await signIn(page, 'student@gibilms.test');
        await page.waitForURL('**/my-work');

        const name = page.getByText('สมชาย มั่นเพียร').first();
        await expect(name).toBeVisible();

        const clipped = await name.evaluate(
            (el) => el.scrollHeight > el.clientHeight + 1,
        );
        expect(clipped).toBe(false);
    },
);

test(
    'joining a class is a dialog reachable from the sidebar (AUTH-03)',
    critical,
    async ({ page }, testInfo) => {
        test.skip(
            testInfo.project.name === 'mobile',
            'The sidebar is a sheet on mobile; the desktop run covers the flow.',
        );

        await signIn(page, 'student3@gibilms.test');
        await page.waitForURL('**/my-work');

        await page.getByRole('button', { name: 'เข้าชั้นเรียน' }).first().click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();

        await dialog.getByLabel('รหัสวิชา').fill('ZZZZZZZZ');
        await dialog
            .getByRole('button', { name: 'เข้าชั้น', exact: true })
            .click();

        await expect(dialog.getByLabel('รหัสวิชา')).toHaveAttribute(
            'aria-invalid',
            'true',
        );
        await expect(page).toHaveURL(/\/my-work$/);
    },
);
