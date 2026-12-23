import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/dev/design-system');
});

test('every clickable element shows the right cursor', async ({ page }) => {
    const wrong = await page.evaluate(() =>
        [
            ...document.querySelectorAll(
                'button, a[href], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=combobox]',
            ),
        ]
            .filter((el) => {
                const cursor = getComputedStyle(el).cursor;

                return el.matches(':disabled')
                    ? cursor !== 'not-allowed'
                    : cursor !== 'pointer';
            })
            .map((el) => el.outerHTML.slice(0, 80)),
    );

    expect(wrong).toEqual([]);
});

test('long dropdowns keep a fixed height and scroll inside', async ({
    page,
}) => {
    await page.getByRole('button', { name: 'เมนูยาว 30 รายการ' }).click();
    const menu = page.getByRole('menu');

    const box = await menu.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        scrollHeight: el.scrollHeight,
        overflowY: getComputedStyle(el).overflowY,
        itemCursor: getComputedStyle(el.querySelector('[role=menuitem]')!)
            .cursor,
    }));

    expect(box.height).toBeLessThanOrEqual(320);
    expect(box.scrollHeight).toBeGreaterThan(box.height);
    expect(box.overflowY).toBe('auto');
    expect(box.itemCursor).toBe('pointer');
});

test('toast countdown pauses on hover without moving', async ({ page }) => {
    await page.getByRole('button', { name: 'หลายรายการพร้อมกัน' }).click();
    const toasts = page.locator('[data-sonner-toast]');
    await expect(toasts).toHaveCount(3);

    const bar = toasts.first().locator('.toast-countdown');
    const read = () =>
        bar.evaluate((el) => {
            const toast = el.closest('[data-sonner-toast]')!;

            return {
                gapToBottom: Math.round(
                    toast.getBoundingClientRect().bottom -
                        el.getBoundingClientRect().bottom,
                ),
                transform: getComputedStyle(el).transform,
                state: getComputedStyle(el).animationPlayState,
            };
        });

    await toasts.first().hover();
    await page.waitForTimeout(300);
    const first = await read();
    await page.waitForTimeout(1000);
    const later = await read();

    expect(first.state).toBe('paused');
    expect(later.transform).toBe(first.transform);
    // The bar stays on the bottom edge of the card while hovered (to-do N2).
    expect(Math.abs(first.gapToBottom)).toBeLessThanOrEqual(2);

    await toasts.first().getByRole('button', { name: 'ปิดการแจ้งเตือน' }).click();
    await expect(toasts).toHaveCount(2);
});

test('theme toggle switches theme', async ({ page }) => {
    const isDark = () =>
        page.evaluate(() =>
            document.documentElement.classList.contains('dark'),
        );
    const before = await isDark();

    await page.getByRole('button', { name: /เปลี่ยนเป็นโหมด/ }).click();

    await expect.poll(isDark).toBe(!before);
});

test('page does not scroll sideways', async ({ page }) => {
    const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
    );

    expect(overflow).toBe(false);
});
