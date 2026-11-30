import { expect, test } from '@playwright/test';
import path from 'node:path';

const artifactDir = process.env.UI_ARTIFACT_DIR ?? path.join(process.cwd(), '../../artifacts/ui-audit');

test.describe('UI audit fixes', () => {
  test('shell layout and clip launcher detail panel', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Clip launcher' }).click();
    await expect(page.getByRole('region', { name: 'Detail editor' })).toBeVisible();
    await page.screenshot({
      path: path.join(artifactDir, '01-detail-panel-clip-launcher.png'),
      fullPage: true,
    });
  });

  test('AI diff ghosts and preview controls', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Generate' }).click();
    await expect(page.getByRole('region', { name: 'AI Diff review' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Preview pending' })).toBeVisible();
    await page.screenshot({
      path: path.join(artifactDir, '02-ai-diff-preview-ghosts.png'),
      fullPage: true,
    });
  });

  test('mixdown export status on web', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Mixdown (WAV)' }).click();
    await expect(page.getByText(/Downloaded mixdown:/)).toBeVisible({ timeout: 15_000 });
    await page.screenshot({
      path: path.join(artifactDir, '03-mixdown-download-success.png'),
      fullPage: true,
    });
  });
});