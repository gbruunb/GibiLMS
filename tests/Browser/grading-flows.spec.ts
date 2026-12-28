import type { Browser, Page } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { critical, expect, test } from './support/fixtures';
import { seed, url } from './support/seed';

/*
 * UAT group 7 (docs/test.md): rubric, releasing grades, returning work and
 * excusing. Each flow uses its own student and, where it releases grades,
 * an assignment no other test grades, since a release covers every draft.
 */

// Each flow walks two people through several pages.
test.describe.configure({ timeout: 90_000 });
test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 768,
    'Staff grading; desktop is enough.',
);

test.use({ role: 'teacher' });

/** A student's own browser, signed in, opened on one of their assignments. */
async function studentOn(
    browser: Browser,
    email: string,
    publication: number,
): Promise<Page> {
    // An empty state: the file's teacher sign-in must not carry over.
    const context = await browser.newContext({
        storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    await new LoginPage(page).signIn(email);
    await page.waitForURL('**/my-work');
    await page.goto(url(`assignments/${publication}`));

    return page;
}

async function handIn(student: Page, text: string) {
    const work = student.getByRole('region', { name: 'งานของคุณ' });
    await work.getByLabel('คำตอบแบบข้อความหรือข้อความถึงผู้สอน').fill(text);
    await work.getByRole('button', { name: 'ส่งงาน', exact: true }).click();
    await expect(student).toHaveURL(/\/receipts\/\d+$/);
    await student.getByRole('link', { name: 'กลับไปที่งาน' }).click();
}

/** The teacher opens one student's work from the grading list. */
async function openStudent(page: Page, publication: number, name: string) {
    await page.goto(url(`publications/${publication}/grading`));
    await page.getByPlaceholder('ชื่อ อีเมล หรือรหัสนักศึกษา').fill(name);
    await page.getByRole('row', { name: new RegExp(name) }).click();
    await page.waitForURL(/\/submissions\/\d+\/grade$/);
}

const dialog = (page: Page) =>
    page.getByRole('alertdialog').or(page.getByRole('dialog'));

/**
 * Presses a button that opens a dialog and waits for its opening animation:
 * a click on a dialog still zooming in can miss (seen under load).
 */
async function openDialog(page: Page, button: string | RegExp) {
    await page
        .getByRole('button', {
            name: button,
            exact: typeof button === 'string',
        })
        .click();
    await expect(dialog(page)).toHaveAttribute('data-state', 'open');
    await page.waitForFunction(() => document.getAnimations().length === 0);
}

test(
    'UAT-CNT-07 GRD-02 GRD-03 GRD-04 rubric scores stay drafts until released; later edits stay hidden',
    critical,
    async ({ page, browser }) => {
        // CNT-07: the midterm project gets a rubric of 20 + 10.
        await page.goto(url(`assignments/3/edit`));
        const rubric = page.getByRole('region', { name: 'Rubric' });
        await rubric.getByRole('button', { name: 'เพิ่มเกณฑ์' }).click();
        await rubric.getByLabel('เกณฑ์ที่ 1', { exact: true }).fill('เนื้อหา');
        await rubric.getByLabel('คะแนนของเกณฑ์ที่ 1').fill('20');
        await rubric.getByRole('button', { name: 'เพิ่มเกณฑ์' }).click();
        await rubric.getByLabel('เกณฑ์ที่ 2', { exact: true }).fill('การนำเสนอ');
        await rubric.getByLabel('คะแนนของเกณฑ์ที่ 2').fill('10');
        await expect(rubric).toContainText('รวม 30 คะแนน');
        await rubric.getByRole('button', { name: 'บันทึก rubric' }).click();
        await expect(
            rubric.getByRole('button', { name: 'บันทึก rubric' }),
        ).toBeDisabled();

        const student = await studentOn(
            browser,
            'student19@gibilms.test',
            seed.midtermProject,
        );
        await handIn(student, 'หัวข้อ: ระบบยืมหนังสือ');

        // GRD-03: 15 + 8 becomes a draft of 23 the student cannot see.
        await openStudent(page, seed.midtermProject, 'ขวัญทิพย์');
        await page.getByLabel(/เนื้อหา/).first().fill('15');
        await page
            .getByLabel(/การนำเสนอ/)
            .first()
            .fill('8');
        await page.getByRole('button', { name: 'บันทึกคะแนนตาม rubric' }).click();
        await expect(page.getByRole('region', { name: 'คะแนน' })).toContainText(
            /ร่าง\s*23/,
        );

        await student.reload();
        await expect(student.locator('main')).not.toContainText('23 / 30');

        // GRD-04: release from the list.
        await page.getByRole('link', { name: 'นักศึกษาทั้งหมด' }).click();
        await openDialog(page, /^ปล่อยคะแนน/);
        await expect(dialog(page)).toContainText('ปล่อยคะแนน 1 คน');
        await dialog(page).getByRole('button', { name: 'ปล่อยคะแนน' }).click();
        await expect(page.getByText('ยังไม่มีคะแนนร่างให้ปล่อย')).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'ปล่อยคะแนน' }),
        ).toHaveCount(0);

        await student.reload();
        const work = student.getByRole('region', { name: 'งานของคุณ' });
        await expect(work).toContainText('23 / 30');
        await expect(work).toContainText(/เนื้อหา\s*15 \/ 20/);
        await expect(work).toContainText(/การนำเสนอ\s*8 \/ 10/);

        // A change after release is a draft again: the student still sees what was released.
        await openStudent(page, seed.midtermProject, 'ขวัญทิพย์');
        await page.getByLabel(/เนื้อหา/).first().fill('10');
        await page
            .getByLabel(/การนำเสนอ/)
            .first()
            .fill('5');
        await page.getByRole('button', { name: 'บันทึกคะแนนตาม rubric' }).click();
        await expect(page.getByRole('region', { name: 'คะแนน' })).toContainText(
            /ร่าง\s*15/,
        );

        await student.reload();
        await expect(work).toContainText('23 / 30');
        await expect(work).toContainText(/เนื้อหา\s*15 \/ 20/);
        await student.context().close();
    },
);

test(
    'UAT-GRD-05 work returned with a new due date; the student sees why and hands in again',
    critical,
    async ({ page, browser }) => {
        const student = await studentOn(
            browser,
            'student13@gibilms.test',
            seed.exercise2,
        );
        await handIn(student, 'ส่งครั้งแรก');

        await openStudent(page, seed.exercise2, 'พรประภา');
        await openDialog(page, 'ส่งกลับให้แก้');
        const due = new Date(Date.now() + 5 * 86_400_000);
        await dialog(page)
            .getByLabel('กำหนดส่งใหม่')
            .fill(`${due.toISOString().slice(0, 10)}T23:59`);
        await dialog(page)
            .getByLabel('ข้อความถึงนักศึกษา (ไม่บังคับ)')
            .fill('เพิ่มคำอธิบายโค้ดด้วย');
        await dialog(page).getByRole('button', { name: 'ยืนยัน' }).click();
        await expect(dialog(page)).toHaveCount(0, { timeout: 15_000 });
        await expect(page.locator('main')).toContainText('(กำหนดส่งเฉพาะคน)');

        await student.reload();
        const notice = student.getByText('ผู้สอนส่งงานกลับให้แก้ไข').locator('..');
        await expect(student.locator('main')).toContainText(
            'ผู้สอนส่งงานกลับให้แก้ไข',
        );
        await expect(student.locator('main')).toContainText('เพิ่มคำอธิบายโค้ดด้วย');
        await expect(student.locator('main')).toContainText('โดย สมศรี ใจดี');
        await expect(student.locator('main')).toContainText('กำหนดส่งใหม่');

        await handIn(student, 'แก้ไขแล้วครับ');
        await expect(notice).toHaveCount(0);
        await expect(
            student.getByRole('region', { name: 'งานของคุณ' }),
        ).toContainText('ส่งแล้ว');
        await student.context().close();

        await page.reload();
        await expect(page.locator('main')).toContainText(
            /เวอร์ชันก่อนหน้า 1 เวอร์ชัน/,
        );
    },
);

test(
    'UAT-GRD-07 excusing needs a reason; the student sees it and it does not count',
    critical,
    async ({ browser }) => {
        // Its own teacher session: the refusal is shown once from the session,
        // and a parallel test on the shared one could take it first. Only tests
        // that check errors or toasts do this; sign-ins are limited to 5 a minute.
        const page = await (
            await browser.newContext({
                storageState: { cookies: [], origins: [] },
            })
        ).newPage();
        await new LoginPage(page).signIn('teacher@gibilms.test');
        await page.waitForURL('**/my-work');
        await openStudent(page, seed.exercise2, 'คำรณ');
        await openDialog(page, 'ยกเว้น');
        const confirm = dialog(page).getByRole('button', { name: 'ยืนยัน' });
        await confirm.click();
        // Refused: the message under the field and as a toast (CLAUDE.md).
        await expect(dialog(page)).toContainText('ต้องกรอกช่องข้อมูล เหตุผล');
        await expect(
            page
                .locator('[data-sonner-toast]')
                .filter({ hasText: 'ต้องกรอกช่องข้อมูล เหตุผล' }),
        ).toBeVisible();
        await expect(page.locator('main')).not.toContainText('คุณได้รับการยกเว้น');

        await dialog(page).getByLabel('เหตุผล').fill('ลาป่วย มีใบรับรองแพทย์');
        await confirm.click();
        await expect(dialog(page)).toHaveCount(0, { timeout: 15_000 });
        await expect(
            page.getByRole('button', { name: 'ยกเลิกการยกเว้น' }),
        ).toBeVisible();

        await page.getByRole('group').filter({ hasText: 'ประวัติสถานะ' }).click();
        await expect(page.locator('main')).toContainText(
            'เหตุผล: ลาป่วย มีใบรับรองแพทย์',
        );

        const student = await studentOn(
            browser,
            'student23@gibilms.test',
            seed.exercise2,
        );
        await expect(student.locator('main')).toContainText(
            'คุณได้รับการยกเว้นงานนี้',
        );
        await expect(student.locator('main')).toContainText(
            'ลาป่วย มีใบรับรองแพทย์',
        );
        await expect(student.locator('main')).toContainText('โดย สมศรี ใจดี');
        await student.context().close();

        await page.goto(url(`courses/${seed.course}/gradebook`));
        await expect(
            page.getByRole('row', { name: /คำรณ ปืนครก/ }),
        ).toContainText('ยกเว้น');
    },
);
