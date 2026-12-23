import { expect, test } from '@playwright/test';

test('unknown pages show the 404 page', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');

    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'ไม่พบหน้านี้' })).toBeVisible();
});

test('a guest opening a protected page sees the 401 page, never the page itself', async ({
    page,
}) => {
    const response = await page.goto('/my-work');

    expect(response?.status()).toBe(401);
    await expect(
        page.getByRole('heading', { name: 'กรุณาเข้าสู่ระบบ' }),
    ).toBeVisible();
    await expect(page.getByText('Dashboard')).toHaveCount(0);
});

test('home button on the 404 page goes straight to login for guests', async ({
    page,
}) => {
    await page.goto('/this-page-does-not-exist');

    // Every page the browser asks for after the click: full loads and Inertia visits.
    const paths: string[] = [];
    page.on('request', (request) => {
        if (
            request.resourceType() === 'document' ||
            request.headers()['x-inertia']
        ) {
            paths.push(new URL(request.url()).pathname);
        }
    });

    await page.getByRole('link', { name: 'กลับหน้าแรก' }).click();
    await page.waitForURL('**/login');

    // The only page requested is /login: no other page can flash first (to-do N5).
    expect(paths).toEqual(['/login']);
});
