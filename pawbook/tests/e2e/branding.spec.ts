import { expect, Page, test } from '@playwright/test';

/**
 * Branding: the app's name is its logo (components/WordMark.tsx), on every
 * screen and in the browser tab. The project's icon from Norbix (the fake
 * host serves one) is the tab's favicon.
 *
 * Goldens: the sign-in page, and the signed-in shell (sidebar + home).
 */

const APP_TITLE = 'Pawbook';
const FAKE_API = `http://127.0.0.1:${process.env.FAKE_API_PORT ?? 3198}`;
const ICON_URL = `${FAKE_API}/__assets/logo.svg`;

// The `next dev` overlay badge is not part of the product.
const hideDevOverlay = (page: Page) =>
  page.evaluate(() =>
    document.querySelectorAll('nextjs-portal').forEach((e) => e.remove()),
  );

/** The word mark shows the app's name; there is no logo image. */
const expectWordMark = async (page: Page) => {
  await expect(page.getByTestId('word-mark').first()).toHaveText(APP_TITLE);
  await expect(page.getByRole('img')).toHaveCount(0);
};

test.beforeEach(async ({ page }) => {
  const res = await page.request.post(`${FAKE_API}/__reset`, { data: {} });
  expect(res.ok()).toBe(true);
});

test('sign-in shows the word mark and the tab title', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expectWordMark(page);
  await expect(page).toHaveTitle(APP_TITLE);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    'href',
    ICON_URL,
  );

  await page.mouse.move(0, 0);
  await hideDevOverlay(page);
  await expect(page).toHaveScreenshot('branding-sign-in.png');
});

test('password reset shows the word mark', async ({ page }) => {
  await page.goto('/sign-in/reset');
  await expect(
    page.getByRole('heading', { name: 'Reset password' }),
  ).toBeVisible();
  await expectWordMark(page);
  await expect(page).toHaveTitle(APP_TITLE);
});

test('the signed-in shell shows the word mark in the sidebar', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      'persist:norbix-admin',
      JSON.stringify({
        auth: JSON.stringify({ token: 'e2e-token', userId: 'usr_e2e' }),
        _persist: JSON.stringify({ version: -1, rehydrated: true }),
      }),
    );
  });
  await page.goto('/');
  await expect(
    // the app's home: the clinic's week
    page.getByRole('heading', { name: /^Good day/ }),
  ).toBeVisible();

  const brand = page.getByTestId('sidebar-brand');
  await expect(brand.getByTestId('word-mark')).toHaveText(APP_TITLE);
  // The old hard-coded header is gone; "Account" stays only as the account menu.
  await expect(brand).not.toContainText('Account');
  await expect(page).toHaveTitle(APP_TITLE);

  await page.mouse.move(0, 0);
  await hideDevOverlay(page);
  // The sidebar only: the page itself shows today's date and the week.
  await expect(page.locator('aside')).toHaveScreenshot('branding-shell.png');
});
