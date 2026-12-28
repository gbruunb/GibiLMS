import type { Browser, Page } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { expect, test } from './support/fixtures';
import { authFile } from './support/roles';
import { seed, url } from './support/seed';

/*
 * UAT groups 5, 11 and 13 (docs/test.md): course materials, comments, search
 * and anyone creating a course. Everyone signs in afresh, so each test has
 * its own session and sees its own toasts (docs/testing.md section 6).
 */

test.describe.configure({ timeout: 90_000 });
test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 768,
    'Desktop is enough for these flows.',
);

async function as(browser: Browser, email: string): Promise<Page> {
    const context = await browser.newContext({
        storageState: { cookies: [], origins: [] },
    });
    const page = await context.newPage();
    await new LoginPage(page).signIn(email);
    await page.waitForURL('**/my-work');

    return page;
}

const toast = (page: Page, text: string) =>
    expect(
        page.locator('[data-sonner-toast]').filter({ hasText: text }),
    ).toBeVisible();
const dialog = (page: Page) =>
    page.getByRole('alertdialog').or(page.getByRole('dialog'));

async function search(page: Page, q: string) {
    await page.goto(`/search?q=${encodeURIComponent(q)}`);
    await expect(page.getByRole('searchbox', { name: 'ค้นหา' })).toHaveValue(q);
}

/** A material on the new material form; returns the page it opens. */
async function newMaterial(
    teacher: Page,
    name: string,
    options: { unit?: string; draft?: boolean; onlySection?: string } = {},
) {
    await teacher.goto(url(`courses/${seed.course}/materials/create`));
    const save = teacher.getByRole('button', { name: 'บันทึก', exact: true });
    await expect(save).toBeDisabled();
    await teacher.getByLabel('ชื่อ', { exact: true }).fill(name);
    if (options.unit) {
        await teacher.getByRole('combobox', { name: 'หน่วย' }).click();
        await teacher.getByRole('option', { name: options.unit }).click();
    }
    if (options.draft) {
        await teacher.getByRole('radio', { name: 'เก็บเป็นร่าง' }).check();
    }
    if (options.onlySection) {
        await teacher.getByRole('radio', { name: 'เฉพาะบาง section' }).check();
        // Tick the one wanted first, then clear the rest: the form keeps at
        // least one section ticked (UAT MAT-02).
        await teacher
            .getByRole('checkbox', { name: options.onlySection, exact: true })
            .check();
        for (const section of ['Sec 1', 'Sec 2'].filter(
            (s) => s !== options.onlySection,
        )) {
            await teacher
                .getByRole('checkbox', { name: section, exact: true })
                .uncheck();
        }
    }
    await save.click();
    await expect(teacher).toHaveURL(/\/materials\/\d+$/);
    await toast(
        teacher,
        options.draft ? 'บันทึกเอกสารเป็นร่างแล้ว' : 'เผยแพร่เอกสารแล้ว',
    );

    return teacher.url();
}

test('UAT-MAT-01 MAT-02 drafts stay with staff; published and per-section materials reach the right students', async ({
    browser,
}) => {
    const teacher = await as(browser, 'teacher@gibilms.test');
    await teacher.goto(url(`courses/${seed.course}`));
    await teacher
        .getByRole('textbox', { name: 'หน่วยหรือสัปดาห์ใหม่' })
        .fill('สัปดาห์ที่ 1: ตัวแปร');
    await teacher.getByRole('button', { name: 'เพิ่มหน่วย' }).click();
    await expect(
        teacher.getByRole('heading', { name: /สัปดาห์ที่ 1: ตัวแปร/ }),
    ).toBeVisible();

    await newMaterial(teacher, 'สไลด์เรื่องตัวแปร', { unit: 'สัปดาห์ที่ 1: ตัวแปร' });
    await expect(teacher.locator('main')).toContainText('สัปดาห์ที่ 1: ตัวแปร');
    const draft = await newMaterial(teacher, 'แบบฝึกอ่านเพิ่มเติม', { draft: true });
    await expect(teacher.locator('main')).toContainText(
        'ร่าง: เห็นเฉพาะผู้สอนและ TA',
    );
    await newMaterial(teacher, 'ติวสอบ Sec 2', { onlySection: 'Sec 2' });

    // Sec 1: the published one only; the draft is 404 even with its link.
    const sec1 = await as(browser, 'student@gibilms.test');
    await sec1.goto(url('sections/1'));
    await sec1.getByRole('tab', { name: 'งานในชั้น' }).click();
    await expect(sec1.locator('main')).toContainText('สไลด์เรื่องตัวแปร');
    await expect(sec1.locator('main')).not.toContainText('แบบฝึกอ่านเพิ่มเติม');
    await expect(sec1.locator('main')).not.toContainText('ติวสอบ Sec 2');
    expect((await sec1.goto(draft))?.status()).toBe(404);

    await search(sec1, 'สไลด์');
    await expect(
        sec1.getByRole('region', { name: /เอกสารประกอบ/ }),
    ).toContainText('สไลด์เรื่องตัวแปร');
    for (const hidden of ['แบบฝึกอ่าน', 'ติวสอบ']) {
        await search(sec1, hidden);
        await expect(
            sec1.getByRole('region', { name: /เอกสารประกอบ/ }),
        ).toHaveCount(0);
    }

    // Sec 2 sees the material meant for it.
    const sec2 = await as(browser, 'student24@gibilms.test');
    await sec2.goto(url('sections/2'));
    await sec2.getByRole('tab', { name: 'งานในชั้น' }).click();
    await expect(sec2.locator('main')).toContainText('ติวสอบ Sec 2');
    await expect(sec2.locator('main')).toContainText('สไลด์เรื่องตัวแปร');
});

test('UAT-COM-01 class comments are for everyone, private comments only for the student and staff', async ({
    browser,
}) => {
    const author = await as(browser, 'student1@gibilms.test');
    await author.goto(url(`assignments/${seed.exercise2}`));
    const classBox = author.getByRole('region', { name: 'ความคิดเห็นในชั้น' });
    const privateBox = author.getByRole('region', { name: 'ความคิดเห็นส่วนตัว' });

    await classBox.getByRole('textbox').fill('ข้อ 3 ใช้ elif ได้ไหม');
    await classBox.getByRole('button', { name: 'โพสต์ในชั้น' }).click();
    await toast(author, 'โพสต์ความคิดเห็นแล้ว');
    await classBox.getByRole('textbox').fill('ใช้ match ได้ด้วยไหม');
    await classBox.getByRole('button', { name: 'โพสต์ในชั้น' }).click();
    // Newest first, under the box.
    await expect(
        classBox.getByText(/ใช้ match ได้ด้วยไหม|ข้อ 3 ใช้ elif ได้ไหม/).first(),
    ).toHaveText(/ใช้ match ได้ด้วยไหม/);

    // Private comments work before handing anything in.
    await privateBox.getByRole('textbox').fill('ขอถามก่อนส่งงานครับ');
    await privateBox.getByRole('button', { name: 'ส่งแบบส่วนตัว' }).click();
    await toast(author, 'ส่งความคิดเห็นส่วนตัวแล้ว');

    const classmate = await as(browser, 'student@gibilms.test');
    await classmate.goto(url(`assignments/${seed.exercise2}`));
    await expect(classmate.locator('main')).toContainText('ข้อ 3 ใช้ elif ได้ไหม');
    await expect(classmate.locator('main')).not.toContainText(
        'ขอถามก่อนส่งงานครับ',
    );

    // Reading only: the shared teacher session is enough (sign-ins are limited).
    const teacher = await (
        await browser.newContext({ storageState: authFile('teacher') })
    ).newPage();
    await teacher.goto(url(`publications/${seed.exercise2}/grading`));
    await expect(
        teacher.getByRole('region', { name: 'ความคิดเห็นในชั้น' }),
    ).toContainText('ใช้ match ได้ด้วยไหม');
    await teacher.getByPlaceholder('ชื่อ อีเมล หรือรหัสนักศึกษา').fill('ธนพร');
    await teacher.getByRole('row', { name: /ธนพร/ }).click();
    await expect(
        teacher.getByRole('region', { name: 'ความคิดเห็นส่วนตัว' }),
    ).toContainText('ขอถามก่อนส่งงานครับ');

    // A student deletes only their own class comment.
    await author.reload();
    const mine = classBox
        .getByRole('article')
        .filter({ hasText: 'ใช้ match ได้ด้วยไหม' });
    await mine.getByRole('button', { name: 'ลบความคิดเห็น' }).click();
    await dialog(author).getByRole('button', { name: 'ลบความคิดเห็น' }).click();
    await toast(author, 'ลบความคิดเห็นแล้ว');
    await expect(classBox).not.toContainText('ใช้ match ได้ด้วยไหม');
});

test('UAT-SRCH-01 search covers every course of the person and nothing else', async ({
    browser,
}) => {
    const student = await as(browser, 'student@gibilms.test');
    await search(student, 'แ');
    await expect(student.locator('main')).toContainText('พิมพ์อย่างน้อย 2 ตัวอักษร');

    await search(student, 'แบบฝึกหัด');
    const work = student.getByRole('region', { name: /^งาน/ });
    await expect(work).toContainText('แบบฝึกหัดที่ 2: เงื่อนไข');
    await expect(work).toContainText('Sec 1');

    await search(student, 'Essay');
    await expect(student.locator('main')).toContainText('Essay 1: Argument');
    await expect(student.locator('main')).toContainText(
        'Demo Institute of Technology',
    );

    const other = await as(browser, 'student1@gibilms.test');
    await search(other, 'Essay');
    await expect(other.locator('main')).not.toContainText('Essay 1: Argument');
});

test('UAT-CRS-01 a student creates a course, teaches it, archives, restores, and deletes an empty one', async ({
    browser,
}) => {
    const owner = await as(browser, 'student4@gibilms.test');
    await owner.goto(url('courses'));
    await owner.getByRole('button', { name: 'วิชาใหม่' }).first().click();
    await owner.getByLabel('รหัสวิชา').fill('CLUB01');
    await owner.getByLabel('ชื่อวิชา').fill('ชมรมเขียนโปรแกรม');
    await owner.getByLabel('section แรก').fill('รุ่น 1');
    await owner.getByRole('button', { name: 'สร้างวิชา' }).click();
    await toast(owner, 'สร้างวิชาแล้ว');
    for (const action of ['งานใหม่', 'quiz ใหม่', 'เอกสารใหม่']) {
        await expect(owner.getByRole('link', { name: action })).toBeVisible();
    }
    const course = owner.url();

    // A classmate joins with the section's code.
    await owner.getByRole('link', { name: 'สมาชิกของ รุ่น 1' }).click();
    const code = (await owner
        .getByRole('region', { name: 'รหัสเข้าชั้น' })
        .getByText(/^[A-Z0-9]{8}$/)
        .textContent())!;
    const member = await as(browser, 'student6@gibilms.test');
    await member.getByRole('button', { name: 'เข้าชั้นเรียน' }).first().click();
    await dialog(member).getByLabel('รหัสวิชา').fill(code);
    await dialog(member)
        .getByRole('button', { name: 'เข้าชั้น', exact: true })
        .click();
    await member.goto(url('courses'));
    await expect(member.locator('main')).toContainText('ชมรมเขียนโปรแกรม');

    // Archive and bring back; a course with members cannot be deleted.
    await owner.goto(course);
    await expect(owner.getByRole('button', { name: 'ลบวิชา' })).toHaveCount(0);
    await owner.getByRole('button', { name: 'เก็บวิชาถาวร' }).click();
    await dialog(owner).getByRole('button', { name: 'เก็บวิชาถาวร' }).click();
    await toast(owner, 'เก็บวิชาถาวรแล้ว');
    await owner.getByRole('button', { name: 'นำวิชากลับมา' }).click();
    await toast(owner, 'นำวิชากลับมาแล้ว');

    // An empty course can be deleted.
    await owner.goto(url('courses'));
    await owner.getByRole('button', { name: 'วิชาใหม่' }).first().click();
    await owner.getByLabel('รหัสวิชา').fill('TMP01');
    await owner.getByLabel('ชื่อวิชา').fill('ทดลองลบ');
    await owner.getByLabel('section แรก').fill('A');
    await owner.getByRole('button', { name: 'สร้างวิชา' }).click();
    await toast(owner, 'สร้างวิชาแล้ว');
    await owner.getByRole('button', { name: 'ลบวิชา' }).click();
    await dialog(owner).getByRole('button', { name: 'ลบวิชา' }).click();
    await toast(owner, 'ลบวิชาแล้ว');
    await expect(owner.locator('main')).not.toContainText('TMP01');
});
