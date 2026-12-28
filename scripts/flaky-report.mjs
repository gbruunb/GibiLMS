// Lists the Playwright tests that failed first and passed on the retry
// ("flaky") from playwright-report/report.json, for the CI run summary.
// Flaky tests do not fail the run, so this is where they become visible
// (docs/testing.md section 7: fix them within a week).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const file = 'playwright-report/report.json';
if (!existsSync(file)) process.exit(0);

const flaky = [];
const walk = (suite, path) => {
    for (const spec of suite.specs ?? []) {
        for (const test of spec.tests ?? []) {
            if (test.status === 'flaky')
                flaky.push(
                    `${test.projectName}: ${[...path, spec.title].join(' > ')}`,
                );
        }
    }
    for (const child of suite.suites ?? []) walk(child, [...path, child.title]);
};
for (const suite of JSON.parse(readFileSync(file, 'utf8')).suites ?? [])
    walk(suite, [suite.title]);

const text = flaky.length
    ? `### Flaky tests (passed only on retry): ${flaky.length}\n\n${flaky.map((t) => `- ${t}`).join('\n')}\n`
    : '### Flaky tests: none\n';
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
