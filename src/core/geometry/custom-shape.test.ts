import { describe, expect, it } from 'vitest';
import rawCatalog from '../../data/catalog.json';
import { parseCatalog } from '../catalog/load';
import { defaultConfig } from '../config/defaults';
import { decodeConfigHash, encodeConfigHash } from '../config/url';
import type { OutlineNode } from '../config/types';
import { CASE_SHAPES, shapeRadius } from './case-shape';
import {
  outlineFromPreset,
  editNode,
  radiusTable,
  registerOutline,
  withOutline,
} from './custom-shape';

const maxError = (shape: string) => {
  const key = registerOutline(outlineFromPreset(shape))!;
  let worst = 0;
  for (let i = 0; i < 360; i++) {
    const theta = (i / 360) * Math.PI * 2;
    worst = Math.max(worst, Math.abs(shapeRadius(key, theta) - shapeRadius(shape, theta)));
  }
  return worst;
};

describe('contour dessiné', () => {
  it.each(CASE_SHAPES)('reprend la forme %s à moins de 2 % près', (shape) => {
    expect(maxError(shape)).toBeLessThan(0.02);
  });

  it('refuse un contour qui se replie sur lui-même', () => {
    const nodes = outlineFromPreset('round').nodes.map((n) => [...n] as OutlineNode);
    // Un nœud tiré au-delà de son voisin : un rayon couperait le contour deux fois.
    nodes[1] = [-0.9, 0.2, -0.9, 0.2, -0.9, 0.2];
    expect(radiusTable(nodes)).toBeNull();
  });

  it('voyage dans le lien et revient avec sa forme', () => {
    const outline = outlineFromPreset('cushion');
    outline.nodes[1] = [0.9, 0.9, 1.05, 0.75, 0.75, 1.05];
    const config = withOutline(defaultConfig(), outline);
    expect(config.case.shape).toMatch(/^outline-/);
    const hash = encodeConfigHash(config);
    const back = decodeConfigHash(hash, parseCatalog(rawCatalog));
    expect(back.notice).toBe('');
    expect(back.config.case.shape).toBe(config.case.shape);
    expect(back.config.case.outline?.nodes[1]).toEqual(outline.nodes[1]);
    expect(shapeRadius(back.config.case.shape, Math.PI / 4)).toBeCloseTo(Math.SQRT2 * 0.9, 1);
  });

  it('répercute un nœud sur ses symétriques, et garde sur l’axe un nœud qui y est', () => {
    const outline = outlineFromPreset('round');
    // Nœud à 45° : ses images à 135°, 315° et 225°.
    const edited = editNode(outline, 1, [0.8, 0.8, 0.9, 0.7, 0.7, 0.9]);
    expect(edited.nodes[3]!.slice(0, 2)).toEqual([-0.8, 0.8]);
    expect(edited.nodes[7]!.slice(0, 2)).toEqual([0.8, -0.8]);
    expect(edited.nodes[5]!.slice(0, 2)).toEqual([-0.8, -0.8]);
    // Nœud à 12 h tiré de côté : il reste sur l'axe vertical.
    const top = editNode(outline, 2, [0.3, 1.1, 0.6, 1.1, 0, 1.1]);
    expect(top.nodes[2]![0]).toBeCloseTo(0);
    // Sans symétrie, seul le nœud bouge.
    const free = editNode(
      { ...outline, symmetry: { vertical: false, horizontal: false } },
      1,
      [0.8, 0.8, 0.9, 0.7, 0.7, 0.9],
    );
    expect(free.nodes[3]).toEqual(outline.nodes[3]);
  });
});
