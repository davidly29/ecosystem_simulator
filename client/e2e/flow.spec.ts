import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Deterministic happy path + a11y gate (spec §3.2, §3.4). The whole wizard works
 * with zero AI and zero backend reads; axe-core must find no WCAG violations on
 * each surface. (Full persona flows beyond step 2 want stable data-testids — a
 * planned follow-up — so this seed covers routing, interaction, and a11y.)
 */
test('environment → intention with no a11y violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /where will life take hold/i })).toBeVisible();

  const home = await new AxeBuilder({ page }).analyze();
  expect(home.violations).toEqual([]);

  await page.getByRole('button', { name: /outdoor pond/i }).click();
  await page.getByRole('button', { name: /4,000 L/ }).click();
  await page.getByRole('button', { name: /choose your inhabitants/i }).click();

  await expect(page).toHaveURL(/\/intention/);
  const intention = await new AxeBuilder({ page }).analyze();
  expect(intention.violations).toEqual([]);
});

test('skip link is the first focusable element', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: /skip to content/i })).toBeFocused();
});
