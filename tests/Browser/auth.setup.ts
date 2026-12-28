import { test as setup } from '@playwright/test';
import { LoginPage } from './pages/login-page';
import { authFile, roles } from './support/roles';
import type { Role } from './support/roles';

// Signs each role in once per run and keeps the cookies (support/fixtures.ts).
for (const role of Object.keys(roles) as Role[]) {
    setup(`sign in as ${role}`, { tag: '@setup' }, async ({ page }) => {
        await new LoginPage(page).signIn(roles[role]);
        await page.waitForURL((u) => !u.pathname.startsWith('/login'));
        await page.context().storageState({ path: authFile(role) });
    });
}
