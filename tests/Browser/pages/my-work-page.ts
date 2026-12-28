import type { Locator, Page } from '@playwright/test';

/** งานของฉัน: the home page after sign-in. */
export class MyWorkPage {
    readonly heading: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { level: 1 });
    }

    async goto() {
        await this.page.goto('/my-work');
    }

    item(title: string | RegExp): Locator {
        return this.page.getByRole('link', { name: title });
    }
}
