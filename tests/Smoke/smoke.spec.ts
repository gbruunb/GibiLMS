import { expect, test } from '@playwright/test';

/*
 * After a deploy: someone can sign in, open their work and upload a file to
 * storage. Uses a smoke account on staging (secrets SMOKE_EMAIL and
 * SMOKE_PASSWORD) who is a student of the assignment at SMOKE_ASSIGNMENT_PATH.
 * The file is removed again, so nothing is left behind.
 */

const env = (name: string) =>
    process.env[name] ?? test.skip(true, `${name} is not set`)!;

test('sign in, open an assignment and upload a small file', async ({
    page,
}) => {
    const email = env('SMOKE_EMAIL') as string;
    const password = env('SMOKE_PASSWORD') as string;
    const assignment = env('SMOKE_ASSIGNMENT_PATH') as string;

    expect((await page.request.get('/up')).status()).toBe(200);

    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await page.getByLabel('อีเมล').fill(email);
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).click();
    await page.waitForURL('**/my-work');

    await page.goto(assignment);
    const work = page.getByRole('region', { name: 'งานของคุณ' });
    await expect(work).toBeVisible();

    const name = `smoke-${Date.now()}.txt`;
    await work.locator('input[type=file]').setInputFiles({
        name,
        mimeType: 'text/plain',
        buffer: Buffer.from('smoke test'),
    });
    const row = work
        .getByRole('listitem')
        .filter({ hasText: name.replace('.txt', '') });
    await expect(row).toContainText(/B|KB/, { timeout: 30_000 });

    await row.getByRole('button', { name: `ลบ ${name}` }).click();
    await expect(row).toHaveCount(0);
});
