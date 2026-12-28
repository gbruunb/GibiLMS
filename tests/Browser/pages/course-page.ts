import type { Locator, Page } from '@playwright/test';
import { seed, url } from '../support/seed';

export class CoursePage {
    readonly heading: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { level: 1 });
    }

    async goto(course: number = seed.course) {
        await this.page.goto(url(`courses/${course}`));
    }

    tab(name: string | RegExp): Locator {
        return this.page.getByRole('tab', { name });
    }
}
