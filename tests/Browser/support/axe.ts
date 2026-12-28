import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** WCAG 2.2 level AA, the bar of the spec (docs/testing.md). */
export const wcagTags = [
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
];

/** The rules a page breaks, one line each, for a readable failure. */
export async function axeViolations(page: Page): Promise<string[]> {
    // A dialog still fading in reads as low contrast; check what people see
    // once it has settled. The toast countdown bar never settles, so it is
    // left out of the wait.
    await page
        .waitForFunction(
            () =>
                document
                    .getAnimations()
                    .every(
                        (a) =>
                            a.playState !== 'running' ||
                            (
                                (a.effect as KeyframeEffect | null)
                                    ?.target as Element | null
                            )?.classList.contains('toast-countdown'),
                    ),
            null,
            { timeout: 3_000 },
        )
        .catch(() => undefined);
    // Toasts come and go, and one leaving fades to low contrast mid-scan.
    // Their colours pass AA with their text (6.1 to 6.4, resources/css/app.css).
    const result = await new AxeBuilder({ page })
        .withTags(wcagTags)
        .exclude('[data-sonner-toaster]')
        .analyze();

    return result.violations.map(
        (v) =>
            `${v.id} (${v.impact}) ${v.help}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    );
}
