/**
 * Instantané du matériau des aiguilles et des index appliqués, relevé avant le nuancier
 * métal unique (documentation/capacites-pieces.md, étape 3). Les changements voulus (teintes
 * d'acier et d'or calées sur le boîtier) y apparaissent explicitement ; tout autre écart est
 * involontaire. Un changement voulu met l'instantané à jour (`npx vitest run -u`).
 */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { defaultConfig } from '../core/config/defaults';
import type { WatchConfig } from '../core/config/types';
import { MaterialLibrary } from './materials';

const round = (value: number) => Number(value.toFixed(6));

function describe(material: THREE.Material) {
  const m = material as THREE.MeshPhysicalMaterial;
  return {
    type: m.type,
    color: m.color.getHexString(),
    metalness: round(m.metalness),
    roughness: round(m.roughness),
    clearcoat: round(m.clearcoat ?? 0),
    clearcoatRoughness: round(m.clearcoatRoughness ?? 0),
  };
}

/** Les cinq aspects d'aiguilles proposés, décrits par la configuration qui les produit. */
const HANDS: Record<string, (config: WatchConfig) => void> = {
  steel: () => {},
  gold: (c) => Object.assign(c.hands, handSurface('gold')),
  blued: (c) => Object.assign(c.hands, handSurface('blued')),
  black: (c) => Object.assign(c.hands, handSurface('black')),
  lacquer: (c) => Object.assign(c.hands, handSurface('lacquer'), { color: '#B83D91' }),
};

/** Ancien aspect d'aiguille, décrit dans le modèle matière et teinte du nuancier. */
function handSurface(aspect: string): Partial<WatchConfig['hands']> {
  if (aspect === 'lacquer') return { material: 'lacquer' };
  return { material: 'metal', metal: aspect === 'gold' ? 'gold-yellow' : (aspect as 'blued') };
}

it.each(Object.keys(HANDS))('%s : matériau des aiguilles', (aspect) => {
  const result: Record<string, ReturnType<typeof describe>> = {};
  for (const refined of [true, false]) {
    const lib = new MaterialLibrary(refined);
    const config = defaultConfig();
    HANDS[aspect]!(config);
    for (const surface of ['face', 'edge', 'plain'] as const)
      result[`${refined ? 'raffiné' : 'aperçu'} · ${surface}`] = describe(
        lib.handMaterial(config, surface),
      );
    lib.dispose();
  }
  expect(result).toMatchSnapshot();
});

it.each(['applied-polished', 'applied-gold', 'applied-blued', 'applied-black', 'applied-lacquer'])(
  '%s : matériau des index',
  (finish) => {
    const lib = new MaterialLibrary();
    const config = defaultConfig();
    // The former single finish, in the material and palette shade model.
    const metal = {
      'applied-gold': 'gold-yellow',
      'applied-blued': 'blued',
      'applied-black': 'black',
    };
    config.dial.indices.material = finish === 'applied-lacquer' ? 'lacquer' : 'metal';
    config.dial.indices.metal = (metal as Record<string, 'gold-yellow'>)[finish] ?? 'steel';
    config.dial.indices.color = '#2F6BD8';
    expect(describe(lib.indexMaterial(config))).toMatchSnapshot();
    lib.dispose();
  },
);
