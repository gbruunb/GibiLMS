import type { Locator, Page } from '@playwright/test';
import { url } from '../support/seed';

/** One assignment in one section, as a student or staff sees it. */
export class AssignmentPage {
    readonly heading: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { level: 1 });
    }

    async goto(publication: number) {
        await this.page.goto(url(`assignments/${publication}`));
    }

    button(name: string | RegExp): Locator {
        return this.page.getByRole('button', { name });
    }
}
