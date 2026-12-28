import type { Page } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { tinker, artisan } from './support/artisan';
import { critical, expect, test } from './support/fixtures';
import { seed, url } from './support/seed';

/*
 * UAT group 8 (docs/test.md) on the seeded "Quiz 1: พื้นฐาน Python" of Sec 1:
 * 5 questions, 20 minutes, one attempt, answers revealed after sending. Each
 * test has its own student, since starting an attempt uses their only try.
 */

test.skip(
    ({ viewport }) => (viewport?.width ?? 0) < 768,
    'One run is enough for the quiz flow.',
);

async function startQuiz(page: Page, email: string) {
    await new LoginPage(page).signIn(email);
    await page.waitForURL('**/my-work');
    await page.goto(url(`assignments/${seed.quiz1}`));
    await expect(page.locator('main')).toContainText('มีเวลา 20 นาทีนับจากเริ่มทำ');
    await expect(page.locator('main')).toContainText('เหลือ 1 จาก 1 ครั้ง');
    await page.getByRole('button', { name: 'เริ่มทำ quiz' }).click();
    await page.waitForURL(/\/quiz-attempts\/\d+$/);
}

const question = (page: Page, n: number) =>
    page
        .locator('main main')
        .getByRole('listitem')
        .nth(n - 1);
const saved = (page: Page, n: number) =>
    expect(question(page, n)).toContainText('บันทึกแล้ว');

test(
    'UAT-QUIZ-02 to 05 answers save at once, survive closing, never carry the key, and are scored',
    critical,
    async ({ page, context }) => {
        // Every page and request of the attempt, to look for the answer key in.
        const bodies: string[] = [];
        page.on('response', async (r) => {
            const type = r.request().resourceType();
            if (type === 'document' || type === 'fetch' || type === 'xhr') {
                bodies.push(await r.text().catch(() => ''));
            }
        });

        await startQuiz(page, 'student5@gibilms.test');

        // QUIZ-02: one choice is a radio, several are checkboxes; each answer saves.
        await question(page, 1).getByRole('radio', { name: 'print()' }).check();
        await saved(page, 1);
        await question(page, 2).getByRole('checkbox', { name: 'int' }).check();
        await question(page, 2).getByRole('checkbox', { name: 'str' }).check();
        await saved(page, 2);
        await question(page, 3).getByRole('radio', { name: 'ถูก' }).check();
        await saved(page, 3);
        await expect(page.getByText('ตอบแล้ว 3 จาก 5 ข้อ')).toBeVisible();
        const attemptUrl = page.url();

        // Closing and coming back keeps the answers; the clock is not reset.
        await page.close();
        const again = await context.newPage();
        again.on('response', async (r) => {
            if (r.request().resourceType() === 'document')
                bodies.push(await r.text().catch(() => ''));
        });
        await again.goto(url(`assignments/${seed.quiz1}`));
        await again.getByRole('link', { name: 'ทำต่อ' }).click();
        await again.waitForURL(attemptUrl);
        await expect(
            question(again, 1).getByRole('radio', { name: 'print()' }),
        ).toBeChecked();
        await expect(
            question(again, 2).getByRole('checkbox', { name: 'str' }),
        ).toBeChecked();

        // QUIZ-03: offline, the change waits and says so; the app retries by
        // itself, so it saves once the line is back without touching anything.
        await context.setOffline(true);
        await question(again, 3).getByRole('radio', { name: 'ผิด' }).check();
        await expect(question(again, 3)).toContainText(
            'ยังไม่บันทึก ระบบกำลังลองใหม่ให้เอง',
        );
        await context.setOffline(false);
        await saved(again, 3);
        await question(again, 3).getByRole('radio', { name: 'ถูก' }).check();
        await saved(again, 3);

        // QUIZ-04: nothing sent to the browser so far holds the answer key.
        // Inertia escapes Thai in its JSON; booleans keep a failure from printing
        // whole pages.
        const sent = bodies
            .join('\n')
            .replace(/\\u([0-9a-f]{4})/gi, (_, hex: string) =>
                String.fromCharCode(parseInt(hex, 16)),
            );
        expect(
            sent.includes('คำสั่งใดใช้แสดงผลทางหน้าจอ'),
            'the questions were sent',
        ).toBe(true);
        expect(sent.includes('isCorrect'), 'isCorrect was sent').toBe(false);
        expect(
            sent.includes('acceptedAnswers'),
            'acceptedAnswers was sent',
        ).toBe(false);

        // QUIZ-05: the short answer is matched loosely; the essay is left out.
        await question(again, 4).getByRole('textbox').fill('  LEN  ');
        await saved(again, 4);
        await again
            .locator('main main')
            .getByRole('button', { name: 'ส่ง quiz' })
            .click();
        const confirm = again
            .getByRole('alertdialog')
            .or(again.getByRole('dialog'));
        await expect(confirm).toContainText('ยังไม่ได้ตอบ 1 ข้อ');
        await confirm.getByRole('button', { name: 'ส่งงาน' }).click();

        // Revealed after sending (this quiz's setting): the review shows the key now.
        await expect(
            again.getByText('ส่ง quiz แล้ว คะแนนจะแสดงที่นี่เมื่อผู้สอนปล่อยคะแนน'),
        ).toBeVisible();
        await expect(
            again.getByRole('img', { name: 'คำตอบที่ถูก' }).first(),
        ).toBeVisible();
    },
);

test(
    'UAT-QUIZ-08 time runs out: the scheduler sends the saved answers',
    critical,
    async ({ page }) => {
        await startQuiz(page, 'student3@gibilms.test');
        await question(page, 3).getByRole('radio', { name: 'ถูก' }).check();
        await saved(page, 3);
        const attempt = page.url().split('/').pop();

        // Twenty minutes and the grace period pass in a moment; then the
        // scheduler runs as it does every minute on the server.
        tinker(
            `App\\Support\\Tenancy\\Tenancy::acrossInstitutions(fn () => App\\Modules\\Quizzes\\Models\\QuizAttempt::query()->whereKey(${attempt})->update(['expires_at' => now()->subMinutes(2)]));`,
        );
        artisan('schedule:run');

        await page.goto(url(`assignments/${seed.quiz1}`));
        await expect(page.getByRole('link', { name: 'ทำต่อ' })).toHaveCount(0);
        await expect(page.locator('main')).toContainText('ใช้ครบทุกครั้งแล้ว');
        await expect(page.locator('main')).toContainText('ครั้งที่ 1');
    },
);
