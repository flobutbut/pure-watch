import { describe, expect, it } from 'vitest';
import rawCatalog from '../data/catalog.json';
import { parseCatalog } from '../core/catalog/load';
import { defaultConfig } from '../core/config/defaults';
import type { WatchConfig } from '../core/config/types';
import { autoMovement, bench, envelopeLabel, withAutoMovement } from './bench';
import { buildTree, findNode, flatten } from './tree';
import { sideDrawing, vectorDrawing } from './vector';

const catalog = parseCatalog(rawCatalog);
const base = defaultConfig();
const sized = (diameterMm: number, thicknessMm = 11): WatchConfig => ({
  ...base,
  case: { ...base.case, diameterMm, thicknessMm },
});

describe('arborescence du mode avancé', () => {
  it('part de la configuration en cours', () => {
    const tree = buildTree(catalog, sized(40));
    expect(tree.id).toBe('watch');
    expect(findNode(tree, 'case')?.detail).toContain('40 mm');
    expect(flatten(tree).map((n) => n.id)).toEqual(
      expect.arrayContaining(['case', 'dial', 'hands', 'movement', 'strap']),
    );
  });

  it('ne propose que les lignes visibles du catalogue', () => {
    const tree = buildTree(catalog, base);
    for (const node of flatten(tree))
      for (const row of node.rows) expect(catalog.rows.some((r) => r.id === row.id)).toBe(true);
    // Sans date, ses réglages de guichet restent cachés.
    const withoutDate = { ...base, complications: [] };
    const complications = findNode(buildTree(catalog, withoutDate), 'complications')!;
    expect(complications.rows.map((r) => r.id)).not.toContain('date-window');
  });
});

describe('bench de mouvements', () => {
  it('un boîtier de 30 mm ne loge aucun NH3x', () => {
    const entries = bench(sized(30));
    const nh = entries.filter((e) => e.movement.id.startsWith('nh'));
    expect(nh.every((e) => e.verdict === 'fail')).toBe(true);
    expect(entries.find((e) => e.movement.id === 'quartz')?.verdict).toBe('check');
  });

  it('bascule vers un calibre qui passe, et garde celui qui passe déjà', () => {
    const watch = { ...sized(40, 12), complications: [], movement: 'nh36' };
    // Sans guichet, le NH38A (sans date) passe avec le moins d'adaptations.
    expect(autoMovement(watch)).toBe('nh38');
    const kept = { ...watch, movement: 'nh38' };
    expect(withAutoMovement(kept)).toBe(kept);
  });

  it('garde le calibre de la montre quand aucun ne passe', () => {
    const narrow = { ...sized(30), movement: 'nh35' };
    expect(autoMovement(narrow)).toBe('nh35');
  });

  it("nomme l'enveloppe avec ses cotes et son verdict", () => {
    const entry = bench(sized(30)).find((e) => e.movement.id === 'nh35')!;
    expect(envelopeLabel(entry)).toBe('NH35A · Ø 27,4 × 5,32 mm · ne passe pas');
  });
});

describe('vue vectorielle', () => {
  it("trace chaque élément et l'enveloppe du calibre", () => {
    const drawing = vectorDrawing({ ...sized(40), movement: 'nh35' });
    const nodes = new Set(drawing.shapes.map((s) => s.node));
    for (const id of ['case', 'dial', 'crown', 'strap', 'hour-minute'] as const)
      expect(nodes.has(id)).toBe(true);
    expect(drawing.envelope?.outline).toContain('A13.7,13.7');
    expect(drawing.shapes.every((s) => !s.d.includes('NaN'))).toBe(true);
  });

  it('dessine boîtier et cornes d’un seul contour, comme le configurateur', () => {
    const config = sized(40);
    const silhouette = vectorDrawing(config).shapes.find((s) => s.also?.includes('lugs'))!;
    expect(silhouette.node).toBe('case');
    // Le contour va jusqu'au bout des cornes, au-delà du rayon de la carrure.
    const ys = [...silhouette.d.matchAll(/-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?)/g)].map((m) =>
      Math.abs(Number(m[1])),
    );
    expect(Math.max(...ys)).toBeGreaterThan(config.case.diameterMm / 2 + 2);
  });

  it('montre le début du bracelet et ses barrettes, de face comme de côté', () => {
    for (const drawing of [vectorDrawing(sized(40)), sideDrawing(sized(40))]) {
      const strap = drawing.shapes.filter((s) => s.node === 'strap');
      // Deux brins (bande et bout ouvert) et deux barrettes au moins.
      expect(strap.length).toBeGreaterThanOrEqual(6);
      expect(drawing.shapes.every((s) => !s.d.includes('NaN'))).toBe(true);
    }
  });

  it('de côté, loge le calibre sous le cadran et cote la hauteur', () => {
    const drawing = sideDrawing({ ...sized(40, 12), movement: 'nh35' });
    expect(drawing.envelope?.outline).toMatch(/^M/);
    expect(drawing.dimension.label).toBe('H 12');
    const nodes = new Set(drawing.shapes.map((s) => s.node));
    for (const id of ['case', 'bezel', 'crystal', 'crown', 'strap'] as const)
      expect(nodes.has(id)).toBe(true);
  });

  it("n'a pas d'enveloppe pour le quartz générique", () => {
    expect(vectorDrawing({ ...base, movement: 'quartz' }).envelope).toBeNull();
    expect(sideDrawing({ ...base, movement: 'quartz' }).envelope).toBeNull();
  });
});
