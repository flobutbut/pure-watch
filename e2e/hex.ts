import type { Page } from '@playwright/test';

/** The HEX field of an open tint row, behind « Personnaliser ». */
export async function hexField(page: Page, scope = page.locator('dialog')) {
  const customize = scope.getByRole('button', { name: 'Personnaliser', exact: true });
  if ((await customize.count()) && (await customize.getAttribute('aria-expanded')) === 'false')
    await customize.click();
  return scope.getByRole('textbox', { name: 'Code HEX' });
}

/**
 * Opens a setting row of the panel (« Encre », « Accent »…) if it is folded. A short choice is
 * always unfolded: it has no row button, and there is nothing to open.
 */
export async function openRow(page: Page, label: string, scope = page.locator('dialog')) {
  const row = scope
    .getByRole('button', { name: new RegExp(`^${label}\\b`) })
    .and(scope.locator('[aria-expanded]'));
  if ((await row.count()) && (await row.first().getAttribute('aria-expanded')) === 'false')
    await row.first().click();
}
