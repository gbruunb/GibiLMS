import type { Page } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { tinker } from './support/artisan';
import { expect, test } from './support/fixtures';

/*
 * An account made with Google has no password. Signing in with Google cannot
 * be done here, so each test signs in with a password and then turns the
 * account into a Google-only one in the E2E database.
 */

test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 768,
    'The dialog and form are the same at both widths.',
);

async function signIn(page: Page, email: string) {
    await new LoginPage(page).signIn(email);
    await page.waitForURL('**/my-work');
}

function makeGoogleOnly(email: string) {
    tinker(
        `$u = App\\Models\\User::where('email', '${email}')->firstOrFail(); $u->forceFill(['password' => null])->save(); App\\Modules\\Integrations\\Models\\GoogleAccount::updateOrCreate(['user_id' => $u->id], ['google_sub' => 'e2e-${email}', 'email' => '${email}']);`,
    );
}

test('without a password, the security area asks to confirm with Google', async ({
    page,
}) => {
    await signIn(page, 'student18@gibilms.test');
    makeGoogleOnly('student18@gibilms.test');

    await page.goto('/settings/security');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('ยังไม่มีรหัสผ่าน');
    await expect(dialog.getByLabel('รหัสผ่าน', { exact: true })).toHaveCount(0);

    const google = dialog.getByRole('link', { name: 'ยืนยันด้วย Google' });
    await expect(google).toHaveAttribute(
        'href',
        /\/settings\/google\/confirm\?retry=/,
    );
});

test('without a password, the form asks only for the new password', async ({
    page,
}) => {
    await signIn(page, 'student16@gibilms.test');

    // Confirm while the account still has its password, then take it away.
    // (Saving here would sign out: the session still holds the old password's
    // hash, which a real Google account never has. Saving is checked in
    // tests/Feature/Integrations/GoogleConfirmTest.php.)
    await page.goto('/settings/security');
    await page
        .getByRole('dialog')
        .getByLabel('รหัสผ่าน', { exact: true })
        .fill('password');
    await page.waitForFunction(() => document.getAnimations().length === 0);
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'ยืนยัน', exact: true })
        .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Confirmed for this session; open the page directly (the retry after
    // the dialog is not what this test checks).
    await page.goto('/settings/security');
    await expect(
        page.getByRole('heading', { name: 'เปลี่ยนรหัสผ่าน' }),
    ).toBeVisible();
    makeGoogleOnly('student16@gibilms.test');
    await page.reload();

    await expect(page.getByRole('heading', { name: 'ตั้งรหัสผ่าน' })).toBeVisible();
    await expect(page.getByLabel('รหัสผ่านปัจจุบัน')).toHaveCount(0);
    await expect(page.getByLabel('รหัสผ่าน', { exact: true })).toBeVisible();
    await expect(page.getByLabel('ยืนยันรหัสผ่าน')).toBeVisible();
});
