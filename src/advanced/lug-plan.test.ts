import { describe, expect, it } from 'vitest';
import { caseConstruction } from '../core/config/case-construction';
import { defaultConfig } from '../core/config/defaults';
import { lugControls } from './lug-plan';

const control = (id: string) => lugControls(defaultConfig()).find((c) => c.id === id)!;

describe('édition des cornes de face', () => {
  it('pose chaque nœud sur les quatre cornes', () => {
    const controls = lugControls(defaultConfig());
    expect(controls.map((c) => c.id)).toEqual(
      expect.arrayContaining(['lug-tip', 'lug-width', 'lug-taper', 'lug-round', 'lug-root']),
    );
    for (const c of controls) expect(c.points).toHaveLength(4);
  });

  it('un nœud ramené sur place ne change rien', () => {
    const config = defaultConfig();
    for (const c of lugControls(config)) {
      const [x, y] = c.points[0]!;
      const next = c.apply(config, x, y);
      const after = lugControls(next).find((k) => k.id === c.id)!.points[0]!;
      expect(Math.hypot(after[0] - x, after[1] - y)).toBeLessThan(0.3);
    }
  });

  it('la largeur suit le nœud et reste dans ses limites', () => {
    const config = defaultConfig();
    const [x, y] = control('lug-width').points[0]!;
    const wider = control('lug-width').apply(config, x + 1, y);
    expect(caseConstruction(wider).lugWidthMm).toBeGreaterThan(caseConstruction(config).lugWidthMm);
    const huge = control('lug-width').apply(config, x + 50, y);
    expect(caseConstruction(huge).lugWidthMm).toBeLessThanOrEqual(5);
    // L'entre-cornes, fixé par le bracelet, ne bouge pas.
    expect(huge.case.lugWidthMm).toBe(config.case.lugWidthMm);
  });

  it('la pointe règle le corne à corne, symétriquement', () => {
    const config = defaultConfig();
    const [x, y] = control('lug-tip').points[3]!;
    const next = control('lug-tip').apply(config, x, y - 2);
    expect(next.case.lugToLugMm).toBeCloseTo(config.case.lugToLugMm + 4, 0);
  });

  it('effilement et raccord changent leur réglage', () => {
    const config = defaultConfig();
    const [tx, ty] = control('lug-taper').points[0]!;
    expect(
      caseConstruction(control('lug-taper').apply(config, tx - 0.8, ty)).taper,
    ).toBeGreaterThan(caseConstruction(config).taper);
    const [rx, ry] = control('lug-root').points[0]!;
    expect(
      caseConstruction(control('lug-root').apply(config, rx + 1.5, ry)).integration,
    ).toBeGreaterThan(caseConstruction(config).integration);
  });

  it('pas de nœuds sans cornes', () => {
    const config = defaultConfig();
    expect(lugControls({ ...config, case: { ...config.case, lugs: 'none' } })).toEqual([]);
  });
});
