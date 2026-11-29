import { expect, test, type Page } from '@playwright/test';
import { linkPayload } from './link';
import { hexField, openRow } from './hex';
test.setTimeout(90_000);
const hash = (payload: object) =>
  `/#v1.${Buffer.from(JSON.stringify(payload)).toString('base64url')}`;
const payload = (page: Page) => linkPayload(page.url());
async function dialRow(page: Page) {
  const grid = page.getByRole('grid');
  await grid.focus();
  for (let i = 0; i < 18; i++) {
    if ((await grid.getAttribute('aria-activedescendant'))?.startsWith('cell-dial-texture-')) break;
    await page.keyboard.press('ArrowUp');
  }
  await expect(grid).toHaveAttribute('aria-activedescendant', /cell-dial-texture-/);
}

test('les finitions conservent couleur, forme et lien partagé', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(hash({ a: 5, aa: 5, x: '#123ABC' }));
  await expect(page.locator('#boot')).toBeHidden({ timeout: 30_000 });
  await dialRow(page);
  await page.keyboard.press('Home');
  const choices = [
    ['plain', 1],
    ['sunburst', 2],
    ['concentric', 12],
    ['vertical-brushed', 13],
    ['circular-brushed', 16],
    ['guilloche', 4],
    ['guilloche-woven-3', 21],
    ['guilloche-chevron', 22],
    ['guilloche-spiral-diamonds', 23],
    ['guilloche-honeycomb', 24],
    ['guilloche-rice', 25],
    ['guilloche-fans', 26],
    ['guilloche-checkerboard', 29],
    ['guilloche-curved-rays', 30],
    ['guilloche-barley', 31],
    ['guilloche-scallops', 32],
    ['grained', 3],
    ['perlage', 27],
    ['clous-de-paris', 10],
    ['tapisserie', 17],
    ['waves', 18],
    ['scales', 19],
  ] as const;
  for (const [index, [texture, id]] of choices.entries()) {
    if (index) await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('grid')).toHaveAttribute(
      'aria-activedescendant',
      `cell-dial-texture-${texture}`,
    );
    await expect(
      page.getByRole('button', { name: 'Couleur du cadran', exact: true }),
    ).toHaveAttribute('data-color', '#123ABC');
    // Plain is the default texture: it leaves the link.
    if (id === 1) expect(payload(page).w).toBeUndefined();
    else expect(payload(page)).toMatchObject({ a: 5, aa: 5, x: '#123ABC', w: id });
  }
  const saved = page.url();
  await page.reload();
  await expect(page.getByRole('grid')).toHaveAttribute('aria-activedescendant', 'cell-hands-sword');
  await dialRow(page);
  await expect(page.getByRole('grid')).toHaveAttribute(
    'aria-activedescendant',
    'cell-dial-texture-scales',
  );
  expect(page.url()).toBe(saved);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Fermer', exact: true })).toBeVisible();
  await page.keyboard.press('2');
  await page.keyboard.press('5');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('la couleur libre du lin se prévisualise et survit au passage par une teinte naturelle', async ({
  page,
}) => {
  await page.goto(hash({ w: 11, x: '#19476B' }));
  await expect(page.getByRole('grid')).toHaveAttribute('aria-activedescendant', 'cell-hands-sword');
  await dialRow(page);
  const trigger = page.getByRole('button', { name: 'Couleur du cadran', exact: true });
  const saved = page.url();
  await trigger.click();
  await openRow(page, 'Couleur du fond');
  await (await hexField(page)).fill('#DAB988');
  expect(page.url()).toBe(saved);
  await page.getByRole('button', { name: 'Rétablir' }).click();
  await page.getByRole('button', { name: 'Fermer les couleurs', exact: true }).click();
  expect(page.url()).toBe(saved);
  await trigger.click();
  await openRow(page, 'Couleur du fond');
  await (await hexField(page)).fill('#DAB988');
  await page.getByRole('button', { name: 'Fermer les couleurs', exact: true }).click();
  expect(payload(page)).toMatchObject({ w: 11, x: '#DAB988' });
  // A natural material (oil) hides the colour, which comes back with coloured metal.
  await page.getByRole('grid').focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('End');
  await expect(page.getByRole('grid')).toHaveAttribute(
    'aria-activedescendant',
    'cell-dial-material-oil',
  );
  await expect(trigger).toHaveCount(0);
  await expect(page.getByText('Teinte naturelle', { exact: true })).toBeVisible();
  await page.keyboard.press('Home');
  await expect(trigger).toHaveAttribute('data-color', '#DAB988');
  expect(payload(page)).toMatchObject({ w: 11, x: '#DAB988' });
});
