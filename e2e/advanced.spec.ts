import { expect, test } from '@playwright/test';
test.setTimeout(90_000);

test('le mode avancé part de la montre en cours et met le mouvement à l’épreuve', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'mobile', 'Mise en page de logiciel : écran large.');
  await page.goto('/');
  await expect(page.locator('#boot')).toBeHidden({ timeout: 15000 });
  const entry = page.getByRole('link', { name: 'Ouvrir cette montre dans le mode avancé' });
  const href = await entry.getAttribute('href');
  // Le lien emporte la configuration en cours, comme le rendu studio.
  expect(href).toMatch(/\/advanced\.html#.+/);
  await entry.click();
  await expect(page).toHaveURL(/\/advanced\.html#/);

  // Trois panneaux : arborescence, vue, propriétés de l'élément sélectionné (le boîtier).
  await expect(page.getByRole('tree', { name: 'Éléments' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Boîtier', level: 2 })).toBeVisible();
  await expect(page.getByLabel('Bench de mouvements')).toBeVisible();
  await expect(page.getByTestId('envelope-label')).toContainText('passe');

  // Les éléments hors sélection passent en transparence.
  const ghosted = page.locator('path[data-node="strap"]').first();
  await expect(ghosted).toHaveAttribute('opacity', '0.18');
  await expect(page.locator('path[data-node="case"]').first()).toHaveAttribute('opacity', '1');

  // Un boîtier de 30 mm ne loge plus le calibre : l'enveloppe passe au rouge.
  const diameter = page.locator('label.field.number', { hasText: 'Ø' }).locator('input');
  await diameter.fill('30');
  await diameter.press('Enter');
  await expect(page.getByTestId('envelope-label')).toContainText('ne passe pas');
  await expect(page.locator('.envelope')).toHaveAttribute('data-verdict', 'fail');

  // Le contour du boîtier se dessine : un nœud tiré entraîne ses symétriques.
  const node = page.getByTestId('outline-node').nth(1);
  const box = (await node.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++)
    await page.mouse.move(box.x + box.width / 2 + i * 4, box.y + box.height / 2 - i * 4);
  await page.mouse.up();
  await expect(page.getByRole('tree').getByText(/^Dessiné/)).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();

  // De côté, la hauteur ne descend pas sous celle qu'exige le calibre.
  await page.getByRole('radio', { name: 'Côté' }).click();
  const top = (await page.locator('[data-control="height"]').boundingBox())!;
  await page.mouse.move(top.x + top.width / 2, top.y + top.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++)
    await page.mouse.move(top.x + top.width / 2, top.y + top.height / 2 + i * 40);
  await page.mouse.up();
  await expect(page.locator('label.field.number', { hasText: 'H' }).locator('input')).toHaveValue(
    '10 mm',
  );
  await page.getByRole('button', { name: 'Annuler' }).click();
  await page.getByRole('radio', { name: 'Face' }).click();

  // De face, la pointe d'une corne règle le corne à corne ; Annuler le rétablit.
  const lugToLug = page
    .locator('label.field.number', { hasText: 'Corne à corne' })
    .locator('input');
  const before = await lugToLug.inputValue();
  const lugTip = (await page.locator('[data-control="lug-tip"]').first().boundingBox())!;
  await page.mouse.move(lugTip.x + lugTip.width / 2, lugTip.y + lugTip.height / 2);
  await page.mouse.down();
  await page.mouse.move(lugTip.x + lugTip.width / 2, lugTip.y - 20, { steps: 5 });
  await page.mouse.up();
  await expect(lugToLug).not.toHaveValue(before);
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(lugToLug).toHaveValue(before);

  // La molette zoome sous le curseur ; le bouton Ajuster recadre l'ensemble.
  const svgBox = (await page.locator('svg.vector').first().boundingBox())!;
  await page.mouse.move(svgBox.x + svgBox.width / 2, svgBox.y + svgBox.height / 3);
  await page.mouse.wheel(0, -400);
  await expect(page.getByRole('button', { name: /Ajuster/ })).toBeVisible();
  await page.getByRole('button', { name: /Ajuster/ }).click();
  await expect(page.getByRole('button', { name: /Ajuster/ })).toHaveCount(0);

  // L'encart s'agrandit à la poignée et intervertit les deux vues.
  const inset = page.getByTestId('inset');
  const insetBefore = (await inset.boundingBox())!;
  const grip = (await page.getByLabel("Agrandir l'encart").boundingBox())!;
  await page.mouse.move(grip.x + 7, grip.y + 7);
  await page.mouse.down();
  await page.mouse.move(grip.x + 107, grip.y + 7, { steps: 5 });
  await page.mouse.up();
  expect((await inset.boundingBox())!.width).toBeGreaterThan(insetBefore.width + 50);
  await page.getByRole('button', { name: 'Mettre la 3D en grand' }).click();
  await expect(page.getByRole('radio', { name: '3D' })).toHaveAttribute('aria-checked', 'true');
  await expect(inset.locator('svg.vector')).toBeVisible();
  await page.getByRole('button', { name: 'Mettre le vectoriel en grand' }).click();
  await expect(page.getByRole('radio', { name: 'Vectoriel' })).toHaveAttribute(
    'aria-checked',
    'true',
  );

  // Annuler rétablit la montre d'origine ; le retour au configurateur garde la montre modifiée.
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByTestId('envelope-label')).toContainText('passe');
  await expect(page.getByRole('link', { name: /Épure/ })).toHaveAttribute('href', /\/#.+/);
});
