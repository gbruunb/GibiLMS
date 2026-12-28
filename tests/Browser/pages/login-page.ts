import type { Locator, Page } from '@playwright/test';

export class LoginPage {
    readonly email: Locator;
    readonly password: Locator;
    readonly submit: Locator;

    constructor(readonly page: Page) {
        this.email = page.getByLabel('อีเมล');
        this.password = page.getByLabel('รหัสผ่าน', { exact: true });
        this.submit = page.getByRole('button', {
            name: 'เข้าสู่ระบบ',
            exact: true,
        });
    }

    async goto() {
        await this.page.goto('/login');
        // A click before the page's script is running does nothing; the first
        // page after a fresh seed and server start is the slowest.
        await this.page.waitForLoadState('networkidle');
    }

    /** Fills and sends the form; does not wait, so failures can be checked. */
    async signIn(email: string, password = 'password') {
        await this.goto();
        await this.email.fill(email);
        await this.password.fill(password);
        await this.submit.click();
    }
}
