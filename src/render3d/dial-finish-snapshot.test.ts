/**
 * Instantané du rendu des finitions de cadran étudiées, relevé avant la séparation en
 * matière, texture et brillance (documentation/correspondance-finitions-cadran.md). Chaque
 * ancienne finition est décrite par sa matière, sa texture et sa brillance de référence.
 *
 * Chaque texture, à sa brillance de référence, doit garder exactement ce matériau : c'est
 * l'aspect validé lors des études de rendu. Un échec signale un changement involontaire.
 * Un changement voulu met l'instantané à jour (`npx vitest run -u`) après contrôle visuel.
 * Les anciens liens de configuration ne sont pas une contrainte pendant la refonte.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defaultConfig } from '../core/config/defaults';
import {
  DIAL_GLOSSES,
  DIAL_TEXTURES,
  REFERENCE_GLOSS,
  type DialGloss,
  type DialMaterial,
  type DialTexture,
} from '../core/config/dial-finishes';
import type { WatchDetails } from '../core/config/details';
import type { HexColor, WatchConfig } from '../core/config/types';
import { DIAL_PATTERN_FINISHES, dialPatternData } from './dial-patterns';
import { MaterialLibrary } from './materials';
import * as textures from './textures';

/** Les textures générées sont remplacées par des textures nommées d'après leur appel. */
function tagged<T extends THREE.Texture>(texture: T, name: string): T {
  texture.name = name;
  return texture;
}
const call = (fn: string, args: unknown[]) =>
  `${fn}(${args.map((a) => (typeof a === 'number' ? round(a) : String(a))).join(', ')})`;

beforeEach(() => {
  vi.spyOn(textures, 'swirlTexture').mockImplementation((...args) =>
    tagged(new THREE.CanvasTexture(), call('swirl', args)),
  );
  vi.spyOn(textures, 'radialAnisotropyTexture').mockImplementation((...args) =>
    tagged(new THREE.CanvasTexture(), call('radialAnisotropy', args)),
  );
  vi.spyOn(textures, 'radialGradientTexture').mockImplementation((...args) =>
    tagged(new THREE.CanvasTexture(), call('radialGradient', args)),
  );
  vi.spyOn(textures, 'radialOcclusionTexture').mockImplementation((...args) =>
    tagged(new THREE.CanvasTexture(), call('radialOcclusion', args)),
  );
  vi.spyOn(textures, 'grainTextures').mockImplementation((...args) => ({
    normal: tagged(new THREE.CanvasTexture(), call('grainNormal', args)),
    roughness: tagged(new THREE.CanvasTexture(), call('grainRoughness', args)),
  }));
  vi.spyOn(textures, 'dialPatternTextures').mockImplementation((...args) => ({
    normal: tagged(new THREE.DataTexture(), call('patternNormal', args)),
    roughness: tagged(new THREE.DataTexture(), call('patternRoughness', args)),
  }));
});
afterEach(() => vi.restoreAllMocks());

function round(value: number) {
  return Number(value.toFixed(6));
}

function mapOf(texture: THREE.Texture | null) {
  if (!texture) return null;
  const repeat = texture.repeat.equals(new THREE.Vector2(1, 1))
    ? ''
    : ` ×${round(texture.repeat.x)},${round(texture.repeat.y)}`;
  return texture.name + repeat;
}

/** Tout ce qui fait l'aspect du cadran, arrondi pour ignorer le bruit des flottants. */
function describe(material: THREE.MeshPhysicalMaterial) {
  return {
    type: material.type,
    color: material.color.getHexString(),
    metalness: round(material.metalness),
    roughness: round(material.roughness),
    clearcoat: round(material.clearcoat),
    clearcoatRoughness: round(material.clearcoatRoughness),
    anisotropy: round(material.anisotropy),
    anisotropyRotation: round(material.anisotropyRotation),
    iridescence: round(material.iridescence),
    iridescenceIOR: round(material.iridescenceIOR),
    iridescenceThicknessRange: material.iridescenceThicknessRange.map(round),
    sheen: round(material.sheen),
    sheenRoughness: round(material.sheenRoughness),
    sheenColor: material.sheenColor.getHexString(),
    normalScale: [round(material.normalScale.x), round(material.normalScale.y)],
    aoMapIntensity: round(material.aoMapIntensity),
    maps: {
      map: mapOf(material.map),
      roughnessMap: mapOf(material.roughnessMap),
      normalMap: mapOf(material.normalMap),
      anisotropyMap: mapOf(material.anisotropyMap),
      iridescenceThicknessMap: mapOf(material.iridescenceThicknessMap),
      aoMap: mapOf(material.aoMap),
    },
  };
}

/** Cas qui touchent des branches différentes du rendu, sans brillance choisie. */
const CASES: { name: string; color: HexColor; details?: WatchDetails['dial']; refined?: false }[] =
  [
    { name: 'foncé', color: '#1F3A5F' },
    { name: 'clair', color: '#D8D2C4' },
    { name: 'aperçu non raffiné', color: '#1F3A5F', refined: false },
    {
      name: 'grain réglé',
      color: '#1F3A5F',
      details: { grainSize: 1.4, grainDepth: 0.7 },
    },
    { name: 'fumé', color: '#1F3A5F', details: { fume: 0.5, edgeColor: 'auto' } },
    { name: 'fumé, bord choisi', color: '#D8D2C4', details: { fume: 1, edgeColor: '#3A2A1A' } },
  ];

type Surface = { material: DialMaterial; texture: DialTexture; gloss: DialGloss };
const metal = (texture: DialTexture): Surface => ({
  material: 'metal',
  texture,
  gloss: REFERENCE_GLOSS[texture],
});

/** Table de correspondance : l'ancien identifiant de finition, et ce qu'il est devenu. */
const STUDIED: Record<string, Surface> = {
  matte: { material: 'metal', texture: 'plain', gloss: 'matte' },
  lacquer: { material: 'metal', texture: 'plain', gloss: 'gloss' },
  'iridescent-pearl': { material: 'mother-of-pearl', texture: 'plain', gloss: 'matte' },
  'iridescent-oil': { material: 'oil', texture: 'plain', gloss: 'matte' },
  ...Object.fromEntries(
    DIAL_TEXTURES.filter((texture) => texture !== 'plain').map((texture) => [
      texture,
      metal(texture),
    ]),
  ),
};

function configFor(surface: Surface, color: HexColor, details?: WatchDetails['dial']) {
  const config: WatchConfig = defaultConfig();
  config.dial = { ...config.dial, ...surface, color };
  if (details) config.details = { ...config.details, dial: details };
  return config;
}

it('couvre les 26 aspects étudiés encore proposés', () => {
  expect(Object.keys(STUDIED)).toHaveLength(26);
});

it.each(Object.keys(STUDIED))('%s : matériau du cadran inchangé', (finish) => {
  const result: Record<string, ReturnType<typeof describe>> = {};
  for (const { name, color, details, refined } of CASES) {
    const lib = new MaterialLibrary(refined ?? true);
    result[name] = describe(lib.dial(configFor(STUDIED[finish]!, color, details)));
    lib.dispose();
  }
  expect(result).toMatchSnapshot();
});

it.each(DIAL_TEXTURES)('%s : les trois brillances', (texture) => {
  const lib = new MaterialLibrary();
  const levels = Object.fromEntries(
    DIAL_GLOSSES.map((gloss) => {
      const material = lib.dial(configFor({ material: 'metal', texture, gloss }, '#1F3A5F'));
      return [
        gloss,
        {
          roughness: round(material.roughness),
          clearcoat: round(material.clearcoat),
          clearcoatRoughness: round(material.clearcoatRoughness),
        },
      ];
    }),
  );
  lib.dispose();
  expect(levels).toMatchSnapshot();
});

/** Empreinte FNV-1a : les cartes de relief ne doivent pas bouger avec la brillance. */
function digest(data: Uint8Array) {
  let hash = 0x811c9dc5;
  for (const byte of data) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0');
}

it('garde les cartes de relief et de rugosité des motifs', () => {
  const result = Object.fromEntries(
    DIAL_PATTERN_FINISHES.map((finish) => {
      const data = dialPatternData(finish, 33.6, 64);
      return [finish, { normal: digest(data.normal), roughness: digest(data.roughness) }];
    }),
  );
  expect(result).toMatchSnapshot();
});
