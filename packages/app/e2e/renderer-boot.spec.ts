import { expect, test } from '@playwright/test';

test.describe('renderer boot', () => {
  test('vite preview loads React shell (no bare libflacjs failure)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.locator('#root')).not.toBeEmpty({ timeout: 20_000 });
    await expect(page.getByText('Reeldemo', { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/trial/i)).toHaveCount(0);
    expect(errors, errors.join('\n')).toEqual([]);
  });
});