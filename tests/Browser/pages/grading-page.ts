import type { Locator, Page } from '@playwright/test';
import { url } from '../support/seed';

/** The list of submissions of one publication, and grading one of them. */
export class GradingPage {
    readonly heading: Locator;
    readonly rows: Locator;
    readonly score: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { level: 1 });
        this.rows = page.getByRole('row');
        this.score = page.getByRole('spinbutton').first();
    }

    async goto(publication: number) {
        await this.page.goto(url(`publications/${publication}/grading`));
    }

    async filter(state: string | RegExp) {
        await this.page.getByRole('radio', { name: state }).click();
    }

    /** Opens the first submission in the list (row 0 is the header). */
    async openFirst() {
        await this.rows.nth(1).click();
        await this.page.waitForURL(/\/submissions\/\d+\/grade$/);
    }
}
