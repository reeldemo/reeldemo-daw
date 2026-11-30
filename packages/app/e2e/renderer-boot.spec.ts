import { expect, test } from '@playwright/test';

test.describe('renderer boot', () => {
  test('vite preview loads React shell (no bare libflacjs failure)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.route('**/*fonts.googleapis.com/**', (route) => route.abort());
    await page.route('**/*fonts.gstatic.com/**', (route) => route.abort());

    await page.goto('/');
    await expect(page.locator('#root')).not.toBeEmpty({ timeout: 20_000 });
    await expect(page.getByText('Reeldemo', { exact: false }).first()).toBeVisible();
    expect(errors, errors.join('\n')).toEqual([]);
  });
});