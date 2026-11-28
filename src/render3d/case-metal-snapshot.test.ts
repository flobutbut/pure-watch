/**
 * Instantané des métaux du boîtier, relevé avant la séparation de la finition en finition et
 * traitement (documentation/capacites-pieces.md, étape 5). Chaque ancienne finition y est
 * décrite dans le modèle courant ; le rendu doit rester identique. Un changement voulu met
 * l'instantané à jour (`npx vitest run -u`).
 */
import * as THREE from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defaultConfig } from '../core/config/defaults';
import type { WatchConfig } from '../core/config/types';
import { MaterialLibrary, type MetalSurface } from './materials';
import * as textures from './textures';

beforeEach(() => {
  vi.spyOn(textures, 'forgedCarbonTexture').mockImplementation(() => {
    const texture = new THREE.CanvasTexture();
    texture.name = 'forgedCarbon';
    return texture;
  });
});
afterEach(() => vi.restoreAllMocks());

const round = (value: number) => Number(value.toFixed(6));

function describe(material: THREE.MeshPhysicalMaterial) {
  return {
    color: material.color.getHexString(),
    metalness: round(material.metalness),
    roughness: round(material.roughness),
    clearcoat: round(material.clearcoat),
    clearcoatRoughness: round(material.clearcoatRoughness),
    anisotropy: round(material.anisotropy),
    map: material.map?.name ?? null,
    // The patina shader is the only one that compiles a patina volume into the material.
    patina: material.onBeforeCompile.toString().includes('patinaVolume'),
  };
}

const MATERIALS = [
  'steel',
  'titanium',
  'bronze',
  'gold-yellow',
  'gold-rose',
  'brass',
  'ceramic',
  'carbon',
];
const FINISHES = ['mixed', 'brushed', 'polished', 'sandblasted', 'pvd-black', 'patina'];
const SURFACES: MetalSurface[] = ['brushed', 'polished', 'satin', 'jewel'];

/** Ancienne finition unique, décrite en finition et traitement. */
function withFinish(config: WatchConfig, finish: string) {
  if (finish === 'pvd-black' || finish === 'patina') {
    config.case.finish = 'mixed';
    config.case.treatment = finish;
  } else config.case.finish = finish;
}

it.each(FINISHES)('%s : métaux du boîtier', (finish) => {
  const result: Record<string, Record<string, ReturnType<typeof describe>>> = {};
  for (const material of MATERIALS) {
    const lib = new MaterialLibrary();
    const config = defaultConfig();
    config.case.material = material;
    withFinish(config, finish);
    result[material] = Object.fromEntries(
      SURFACES.map((surface) => [surface, describe(lib.caseMetal(config, surface))]),
    );
    lib.dispose();
  }
  expect(result).toMatchSnapshot();
});
