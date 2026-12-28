import { truncateSync, writeFileSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import { AssignmentPage } from './pages/assignment-page';
import { LoginPage } from './pages/login-page';
import { critical, expect, test } from './support/fixtures';
import { authFile } from './support/roles';
import { seed } from './support/seed';

/*
 * UAT group 6 (docs/test.md): handing work in. Each test signs in its own
 * student of Sec 1 who has not submitted, because submitting changes data;
 * none of them is used by another test (docs/testing.md section 6).
 */

// No trace here: a trace keeps every uploaded byte, and these tests send
// files of 20 MB and more (a failed run once filled the disk). A screenshot
// of the failure is still kept.
test.use({ trace: 'off', screenshot: 'only-on-failure' });

const longName =
    'รายงานการทดลองครั้งที่หนึ่งฉบับสมบูรณ์แก้ไขล่าสุดตามคำแนะนำอาจารย์_final_v2.pdf';
const pdf = (name: string, size = 2048) => ({
    name,
    mimeType: 'application/pdf',
    buffer: Buffer.alloc(size, 'a'),
});
const parts = '**/local-storage/parts/**';

async function openAs(
    page: Page,
    email: string,
    publication: number,
): Promise<AssignmentPage> {
    await new LoginPage(page).signIn(email);
    await page.waitForURL('**/my-work');
    const assignment = new AssignmentPage(page);
    await assignment.goto(publication);

    return assignment;
}

const work = (page: Page) => page.getByRole('region', { name: 'งานของคุณ' });
const fileInput = (page: Page) => work(page).locator('input[type=file]');
const submit = (page: Page) =>
    work(page).getByRole('button', { name: /^ส่งงาน$|รออัปโหลดไฟล์/ });

test.describe('desktop flows', () => {
    test.skip(
        ({ viewport }) => (viewport?.width ?? 0) < 768,
        'SUB-09 covers the phone size.',
    );

    test(
        'UAT-SUB-01 SUB-02 SUB-04 submit files, a link and text; receipt; withdraw and resubmit',
        critical,
        async ({ page, browser }) => {
            await openAs(page, 'student7@gibilms.test', seed.exercise2);
            await expect(work(page)).toContainText(
                /ใช้บัญชี\s*student7@gibilms\.test/,
            );
            await expect(work(page)).toContainText('เห็นเฉพาะผู้สอนและ TA');

            // Slow the parts down so the waiting button can be seen.
            await page.route(parts, async (route) => {
                await new Promise((r) => setTimeout(r, 1500));
                await route.continue();
            });
            await fileInput(page).setInputFiles([
                pdf('small.pdf'),
                pdf(longName),
            ]);
            await expect(submit(page)).toHaveText(/รออัปโหลดไฟล์/);
            await expect(submit(page)).toBeDisabled();
            await expect(submit(page)).toHaveText('ส่งงาน', { timeout: 15_000 });
            await page.unroute(parts);

            // The long name stays on one line inside the card and keeps ".pdf".
            const row = work(page)
                .getByRole('listitem')
                .filter({ hasText: 'final_v2' });
            await expect(row).toContainText('.pdf');
            const [box, card] = await Promise.all([
                row.boundingBox(),
                work(page).boundingBox(),
            ]);
            expect(box!.x + box!.width).toBeLessThanOrEqual(
                card!.x + card!.width,
            );
            expect(box!.height).toBeLessThan(80);
            const cut = await row
                .locator('*')
                .evaluateAll((els) =>
                    els.some((el) => el.scrollWidth > el.clientWidth),
                );
            expect(cut).toBe(true);

            await work(page).getByRole('button', { name: 'เพิ่มลิงก์' }).click();
            await work(page)
                .getByRole('textbox', { name: 'ลิงก์' })
                .fill('https://example.com');
            await work(page)
                .getByLabel('คำตอบแบบข้อความหรือข้อความถึงผู้สอน')
                .fill('ส่งงานครับ');
            await submit(page).click();

            const receipt = page.getByRole('region', {
                name: 'ใบยืนยันการส่งงาน',
            });
            await expect(receipt).toContainText('(เวลาจากเซิร์ฟเวอร์)');
            await expect(receipt).toContainText(/GL-[A-Z0-9]{4}-[A-Z0-9]{4}/);
            await expect(receipt).toContainText('small.pdf');
            const reference = (await receipt.textContent())!.match(
                /GL-[A-Z0-9]{4}-[A-Z0-9]{4}/,
            )![0];

            // SUB-02: sending opens the full receipt; the reference copies, the
            // printout has no menus, and a classmate gets 404.
            await expect(page).toHaveURL(/\/u\/test-u\/receipts\/\d+$/);
            await page
                .context()
                .grantPermissions(['clipboard-read', 'clipboard-write']);
            await receipt
                .getByRole('button', { name: 'คัดลอกเลขอ้างอิง' })
                .click();
            await expect(page.getByText('คัดลอกแล้ว').first()).toBeVisible();
            expect(
                await page.evaluate(() => navigator.clipboard.readText()),
            ).toBe(reference);
            await page.emulateMedia({ media: 'print' });
            await expect(
                page.getByRole('button', { name: 'พิมพ์' }),
            ).toBeHidden();
            await expect(
                page.getByRole('link', { name: 'กลับไปที่งาน' }),
            ).toBeHidden();
            await page.emulateMedia({ media: 'screen' });
            const receiptUrl = page.url();

            const classmate = await browser.newContext({
                storageState: authFile('student'),
            });
            const other = await classmate.newPage();
            expect((await other.goto(receiptUrl))?.status()).toBe(404);
            await classmate.close();

            // SUB-04: withdraw before the due date, then hand in version 2.
            await page.getByRole('link', { name: 'กลับไปที่งาน' }).click();
            await work(page).getByRole('button', { name: 'ถอนงาน' }).click();
            const dialog = page
                .getByRole('alertdialog')
                .or(page.getByRole('dialog'));
            await expect(dialog).toContainText('ยังไม่ส่ง');
            await dialog.getByRole('button', { name: 'ถอนงาน' }).click();
            await expect(work(page)).toContainText('ยังไม่ส่ง');

            await fileInput(page).setInputFiles(pdf('photo.pdf'));
            await expect(submit(page)).toHaveText('ส่งงาน', { timeout: 15_000 });
            await submit(page).click();
            await page.getByRole('link', { name: 'กลับไปที่งาน' }).click();
            await expect(page.getByText('เวอร์ชันที่ 1')).toBeVisible();
            await expect(page.getByText('เวอร์ชันที่ 2')).toBeVisible();
        },
    );

    test(
        'UAT-SUB-03 handing in nothing asks first',
        critical,
        async ({ page }) => {
            await openAs(page, 'student11@gibilms.test', seed.exercise2);

            await submit(page).click();
            const dialog = page
                .getByRole('alertdialog')
                .or(page.getByRole('dialog'));
            await expect(dialog).toContainText('ยังไม่ได้แนบอะไร');
            await dialog.getByRole('button', { name: 'ย้อนกลับ' }).click();
            await expect(work(page)).toContainText('ยังไม่ส่ง');

            await submit(page).click();
            await dialog.getByRole('button', { name: 'ส่งโดยไม่แนบ' }).click();
            await expect(
                page.getByRole('region', { name: 'ใบยืนยันการส่งงาน' }),
            ).toBeVisible();
        },
    );

    test(
        'UAT-SUB-05 no withdraw after the due date',
        critical,
        async ({ page }) => {
            await openAs(page, 'student@gibilms.test', seed.exercise1);
            await expect(work(page)).toBeVisible();
            await expect(
                page.getByRole('button', { name: 'ถอนงาน' }),
            ).toHaveCount(0);
        },
    );

    test(
        'UAT-SUB-07 too big and unknown files are refused before upload',
        critical,
        async ({ page }, info) => {
            await openAs(page, 'student15@gibilms.test', seed.exercise2);
            let uploads = 0;
            page.on(
                'request',
                (r) => r.url().includes('/local-storage/parts/') && uploads++,
            );

            // A sparse file: 101 MB on paper, no space on disk.
            const huge = info.outputPath('huge.zip');
            writeFileSync(huge, '');
            truncateSync(huge, 101 * 1024 * 1024);
            await fileInput(page).setInputFiles(huge);
            await expect(
                page.getByText('ไฟล์ใหญ่เกิน 100 MB').first(),
            ).toBeVisible();

            await fileInput(page).setInputFiles({
                name: 'app.exe',
                mimeType: 'application/x-msdownload',
                buffer: Buffer.from('MZ'),
            });
            await expect(page.getByText('ไม่รับไฟล์ชนิดนี้').first()).toBeVisible();
            expect(uploads).toBe(0);
        },
    );

    test(
        'UAT-SUB-08 a dropped connection resumes in the same row without sending done parts again',
        critical,
        async ({ page }, info) => {
            await openAs(page, 'student17@gibilms.test', seed.exercise2);
            const sent: string[] = [];
            // The uploader retries a part 4 times by itself, so the line stays down
            // until it gives up, like a real outage.
            let offline = true;
            await page.route(parts, async (route) => {
                const part = route
                    .request()
                    .url()
                    .split('?')[0]
                    .split('/')
                    .pop()!;
                sent.push(part);
                if (part === '2' && offline) {
                    await route.abort('internetdisconnected');
                } else {
                    await route.continue();
                }
            });

            // Three parts of 8 MB; the second one cannot get through.
            // A file on disk, as a person picks it: the uploader knows the same file
            // by name, size and modified time, and a buffer gets a new time each pick.
            const big = info.outputPath('big.zip');
            writeFileSync(big, '');
            truncateSync(big, 20 * 1024 * 1024);
            await fileInput(page).setInputFiles(big);
            await expect(work(page)).toContainText(
                'การเชื่อมต่อหลุด เลือกไฟล์เดิมอีกครั้งเพื่ออัปโหลดต่อจากที่ค้างไว้',
                { timeout: 20_000 },
            );
            await expect(page.locator('body')).not.toContainText(
                'Failed to fetch',
            );
            offline = false;

            await fileInput(page).setInputFiles(big);
            await expect(submit(page)).toHaveText('ส่งงาน', { timeout: 30_000 });
            expect(sent.filter((p) => p === '1')).toHaveLength(1);
            await expect(work(page).getByText('big.zip')).toHaveCount(1);

            await submit(page).click();
            await expect(
                page.getByRole('region', { name: 'ใบยืนยันการส่งงาน' }),
            ).toContainText('big.zip');
        },
    );

    test(
        'UAT-SUB-06 late work is marked late; missing work is marked missing',
        critical,
        async ({ page, browser }) => {
            const teacherSees = async (b: Browser) => {
                const context = await b.newContext({
                    storageState: authFile('teacher'),
                });
                const grading = await context.newPage();
                await grading.goto(
                    `/u/test-u/publications/${seed.exercise1}/grading`,
                );
                return { context, grading };
            };

            await new LoginPage(page).signIn('student23@gibilms.test');
            await page.waitForURL('**/my-work');
            const row = page.getByRole('link', { name: /แบบฝึกหัดที่ 1/ });
            await expect(row).toContainText('ขาดส่ง');

            const before = await teacherSees(browser);
            await expect(
                before.grading.getByRole('row', { name: /คำรณ ปืนครก/ }),
            ).toContainText('ขาดส่ง');
            await before.context.close();

            await row.click();
            await work(page)
                .getByLabel('คำตอบแบบข้อความหรือข้อความถึงผู้สอน')
                .fill('ส่งช้าครับ');
            await submit(page).click();
            await expect(work(page)).toContainText('ส่งช้า');

            const after = await teacherSees(browser);
            await expect(
                after.grading.getByRole('row', { name: /คำรณ ปืนครก/ }),
            ).toContainText('ส่งช้า');
            await after.context.close();
        },
    );
});

test(
    'UAT-SUB-09 submitting at phone width',
    critical,
    async ({ page }, info) => {
        test.skip(info.project.name !== 'mobile', 'Phone size only.');

        await openAs(page, 'student9@gibilms.test', seed.exercise2);
        await fileInput(page).setInputFiles({
            name: 'photo.jpg',
            mimeType: 'image/jpeg',
            buffer: Buffer.alloc(4096, 'c'),
        });
        await expect(submit(page)).toHaveText('ส่งงาน', { timeout: 15_000 });
        await submit(page).click();

        await expect(
            page.getByRole('region', { name: 'ใบยืนยันการส่งงาน' }),
        ).toContainText('photo.jpg');
        const sideways = await page.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(sideways).toBe(false);
    },
);
