import { describe, expect, it } from 'vitest';
import { caseConstruction } from '../core/config/case-construction';
import { defaultConfig } from '../core/config/defaults';
import { watchDimensions } from '../core/geometry/dimensions';
import { lugLayout } from '../render3d/parts/lugs';
import { profileControls, thicknessFloor } from './profile';

const base = defaultConfig();
const watch = {
  ...base,
  movement: 'nh35',
  case: { ...base.case, diameterMm: 40, thicknessMm: 12 },
};
const control = (id: string, config = watch) => profileControls(config).find((c) => c.id === id)!;

describe('vue de côté éditable', () => {
  it('ne descend pas sous la hauteur qu’exige le calibre', () => {
    const floor = thicknessFloor(watch);
    expect(floor).toBe(10);
    const flattened = control('height').apply(watch, 0, 0.5);
    expect(flattened.case.thicknessMm).toBe(floor);
    const taller = control('height').apply(watch, 0, watchDimensions(watch).z.crystalTop * 1.25);
    expect(taller.case.thicknessMm).toBeCloseTo(15, 0);
  });

  it('la pointe des cornes règle la longueur corne à corne et l’épaisseur en pointe', () => {
    const tip = control('tip');
    const [y, z] = tip.points[0]!;
    const next = tip.apply(watch, y + 1.5, z - 0.5);
    expect(next.case.lugToLugMm).toBeCloseTo(watch.case.lugToLugMm + 3, 1);
    expect(caseConstruction(next).tipThicknessMm).toBeCloseTo(
      caseConstruction(watch).tipThicknessMm - 0.5,
      1,
    );
  });

  it('le début et le galbe de la descente retrouvent leur réglage', () => {
    for (const [id, key] of [
      ['descent', 'transition'],
      ['dome', 'dome'],
    ] as const) {
      const c = control(id);
      const [y, z] = c.points[0]!;
      const same = c.apply(watch, y, z);
      expect(caseConstruction(same)[key]).toBeCloseTo(caseConstruction(watch)[key], 1);
    }
    const later = control('descent').apply(
      watch,
      lugLayout(watch, watchDimensions(watch), false).yTip,
      0,
    );
    expect(caseConstruction(later).transition).not.toBe(caseConstruction(watch).transition);
  });

  it('abaisser le dessous de la pointe le rend courbe', () => {
    const c = control('underside');
    const [y, z] = c.points[0]!;
    expect(caseConstruction(c.apply(watch, y, z - 1)).underside).toBe('curved');
  });
});
