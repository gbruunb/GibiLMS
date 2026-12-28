import type { Locator, Page } from '@playwright/test';
import { url } from '../support/seed';

/** A quiz: the student's start page and attempt, and the staff overview. */
export class QuizPage {
    readonly heading: Locator;

    constructor(readonly page: Page) {
        this.heading = page.getByRole('heading', { level: 1 });
    }

    async goto(publication: number) {
        await this.page.goto(url(`assignments/${publication}`));
    }

    async gotoOverview(publication: number) {
        await this.page.goto(url(`publications/${publication}/quiz`));
    }

    question(text: string | RegExp): Locator {
        return this.page.getByRole('group', { name: text });
    }
}
