import type { Locator, Page } from '@playwright/test';

/**
 * The HEX field: behind « Personnaliser » in a tint row (compact picker), or in the folded
 * « Avancé » section of a full colour field.
 */
export async function hexField(page: Page, scope = page.locator('dialog')) {
  const customize = scope.getByRole('button', { name: 'Personnaliser', exact: true });
  if ((await customize.count()) && (await customize.getAttribute('aria-expanded')) === 'false')
    await customize.click();
  const advanced: Locator = scope.locator('details.advanced');
  if (
    (await advanced.count()) &&
    !(await advanced.evaluate((details: HTMLDetailsElement) => details.open))
  )
    await advanced.locator('summary').click();
  return scope.getByRole('textbox', { name: 'Code HEX' });
}

/** Opens a setting row of the panel (« Encre », « Accent »…) if it is folded. */
export async function openRow(page: Page, label: string, scope = page.locator('dialog')) {
  const row = scope.getByRole('button', { name: new RegExp(`^${label}\\b`) });
  if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
}
