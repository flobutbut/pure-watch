import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { caseConstruction } from '../../core/config/case-construction';
import { defaultConfig } from '../../core/config/defaults';
import type { WatchConfig } from '../../core/config/types';
import { watchDimensions } from '../../core/geometry/dimensions';
import { MaterialLibrary } from '../materials';
import { buildStrap } from './strap';

/** Per mesh name: vertex count and the sum of positions, rounded. */
function signature(group: THREE.Group) {
  const result: Record<string, [number, number, number, number]> = {};
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const pos = object.geometry.attributes.position!;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i < pos.count; i++) {
      x += pos.getX(i);
      y += pos.getY(i);
      z += pos.getZ(i);
    }
    const key = object.name;
    const [c, a, b, d] = result[key] ?? [0, 0, 0, 0];
    result[key] = [c + pos.count, a + x, b + y, d + z];
  });
  for (const key of Object.keys(result))
    result[key] = result[key]!.map((v) => Math.round(v)) as [number, number, number, number];
  return result;
}

const build = (config: WatchConfig, lib: MaterialLibrary) =>
  buildStrap(config, watchDimensions(config), lib, false, 'live');

describe('bracelet replié sur un nouveau logement', () => {
  it('donne le même bracelet que construit de zéro', () => {
    const base = defaultConfig();
    // Des cornes plus longues et plus fines déplacent le logement de la barrette.
    const moved: WatchConfig = {
      ...base,
      case: {
        ...base.case,
        lugToLugMm: base.case.lugToLugMm + 3,
        construction: { ...caseConstruction(base), tipThicknessMm: 2, dome: 0.8 },
      },
    };
    const shared = new MaterialLibrary(false, false);
    build(base, shared);
    const replayed = build(moved, shared);
    const fresh = build(moved, new MaterialLibrary(false, false));
    expect(signature(replayed)).toEqual(signature(fresh));
    expect(signature(replayed)).not.toEqual(signature(build(base, shared)));
  });

  it('est bien plus rapide qu’une construction complète', () => {
    const base = defaultConfig();
    const lib = new MaterialLibrary(false, false);
    const at = (lugToLugMm: number): WatchConfig => ({
      ...base,
      case: { ...base.case, lugToLugMm },
    });
    let t = performance.now();
    build(at(48), lib);
    const first = performance.now() - t;
    t = performance.now();
    build(at(49), lib);
    const again = performance.now() - t;
    expect(again).toBeLessThan(first / 2);
  });
});
