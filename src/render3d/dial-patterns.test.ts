import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { DIAL_PATTERN_FINISHES, dialPatternData, dialPatternHeight } from './dial-patterns';
import * as textures from './textures';
import { MaterialLibrary } from './materials';
import { defaultConfig } from '../core/config/defaults';
import { proportionsForDiameter } from '../core/geometry/dimensions';
import { CASE_SHAPES } from '../core/geometry/case-shape';
import rawCatalog from '../data/catalog.json';
import { parseCatalog } from '../core/catalog/load';
import { decodeConfigHash, encodeConfigHash } from '../core/config/url';
import { ambienceFor } from '../ui/ambience';
import { hasIntrinsicColor } from '../core/config/dial';
import { REFERENCE_GLOSS } from '../core/config/dial-finishes';

afterEach(() => vi.restoreAllMocks());

it.each(DIAL_PATTERN_FINISHES)(
  '%s: deterministic relief, unit normals and nonconstant roughness',
  (finish) => {
    const data = dialPatternData(finish, 33.6, 256);
    expect(dialPatternData(finish, 33.6, 256)).toBe(data);
    const normals = new Set<number>(),
      roughness = new Set<number>();
    for (let i = 0; i < data.normal.length; i += 16) {
      const [x, y, z] = [0, 1, 2].map((channel) => (data.normal[i + channel]! / 255) * 2 - 1);
      expect(Math.hypot(x!, y!, z!)).toBeCloseTo(1, 1);
      expect(data.normal[i + 3]).toBe(255);
      expect(data.roughness[i + 3]).toBe(255);
      normals.add(data.normal[i]!);
      roughness.add(data.roughness[i]!);
    }
    expect(normals.size).toBeGreaterThan(4);
    expect(roughness.size).toBeGreaterThan(10);
  },
);

it('creates genuinely different fields and retains physical pattern placement', () => {
  const signatures = DIAL_PATTERN_FINISHES.map((finish) =>
    Array.from({ length: 60 }, (_, i) =>
      dialPatternHeight(finish, i * 0.13 - 3.2, i * 0.27 - 6.7).toFixed(4),
    ).join(','),
  );
  expect(new Set(signatures).size).toBe(DIAL_PATTERN_FINISHES.length);
  expect(dialPatternHeight('clous-de-paris', 0.475, 0.475)).toBeGreaterThan(
    dialPatternHeight('clous-de-paris', 0, 0),
  );
  expect(dialPatternHeight('concentric', 2, 3)).toBeCloseTo(
    dialPatternHeight('concentric', 3, 2),
    10,
  );
  const map = textures.dialPatternTextures('vertical-brushed', 33.6, 128);
  expect(map.normal.colorSpace).toBe(THREE.NoColorSpace);
  expect(map.normal.minFilter).toBe(THREE.LinearMipmapLinearFilter);
  expect(map.normal.generateMipmaps).toBe(true);
  let x = 0,
    y = 0;
  const pixels = map.normal.image.data!;
  for (let i = 0; i < pixels.length; i += 4) {
    x += Math.abs(pixels[i]! - 127.5);
    y += Math.abs(pixels[i + 1]! - 127.5);
  }
  expect(x).toBeGreaterThan(y * 2);
  map.normal.dispose();
  map.roughness.dispose();
  for (const [span, size] of [
    [0, 512],
    [NaN, 512],
    [33, 0],
    [33, 2048],
  ])
    expect(() => dialPatternData('linen', span!, size!)).toThrow(RangeError);
});

it('weaves bundles of three distinct strands and mirrors the mitred chevrons', () => {
  const woven = (across: number) => {
    const u = 0.5 * 1.8,
      v = across * 1.8;
    return dialPatternHeight('guilloche-woven-3', (u - v) / Math.SQRT2, (u + v) / Math.SQRT2);
  };
  for (const crest of [1 / 6, 1 / 2, 5 / 6]) expect(woven(crest)).toBeGreaterThan(0.9);
  for (const gap of [1 / 3, 2 / 3]) expect(woven(gap)).toBeLessThan(0.5);
  for (const y of [-2.3, -0.6, 0.3, 1.8]) {
    expect(dialPatternHeight('guilloche-chevron', 1.4 - 0.4, y)).toBeCloseTo(
      dialPatternHeight('guilloche-chevron', 1.4 + 0.4, y),
      10,
    );
  }
  expect(dialPatternHeight('guilloche-chevron', 1.4, 0.3)).toBeCloseTo(0.08);
});

it('cuts closed hexagonal cells and elongated rice grains on staggered rows', () => {
  const hexCentre = dialPatternHeight('guilloche-honeycomb', 0, 0);
  expect(hexCentre).toBeCloseTo(
    dialPatternHeight('guilloche-honeycomb', Math.sqrt(3) * 0.65, 0),
    10,
  );
  expect(hexCentre).toBeGreaterThan(
    dialPatternHeight('guilloche-honeycomb', (Math.sqrt(3) * 0.65) / 2, 0),
  );
  expect(dialPatternHeight('guilloche-rice', 0, 0)).toBeGreaterThan(0.8);
  expect(dialPatternHeight('guilloche-rice', 0.6, 0)).toBe(0.08);
  expect(dialPatternHeight('guilloche-rice', 0.6, 0.95)).toBeCloseTo(
    dialPatternHeight('guilloche-rice', 0, 0),
    10,
  );
});

it('turns the striations by 90 degrees between adjacent checkerboard squares', () => {
  const sample = (x: number, y: number) => dialPatternHeight('guilloche-checkerboard', x, y);
  expect(sample(0.45, 0.45)).toBeCloseTo(sample(0.45, 0.675));
  expect(sample(0.675, 0.45)).toBeGreaterThan(sample(0.45, 0.45));
  expect(sample(2.25, 0.45)).toBeCloseTo(sample(2.475, 0.45));
  expect(sample(2.25, 0.675)).toBeGreaterThan(sample(2.25, 0.45));
});

it('joins the curved rays across the angular seam and softens their centre', () => {
  const sample = (r: number, a: number) =>
    dialPatternHeight('guilloche-curved-rays', r * Math.cos(a), r * Math.sin(a));
  const period = (Math.PI * 2) / 42;
  expect(sample(0.8, 0.3)).toBe(0.5);
  for (const radius of [5, 12, 18]) {
    const crest = 1.05 * (1 - Math.exp(-radius / 11)) + 0.74 * period;
    expect(sample(radius, crest)).toBeCloseTo(0.9);
    expect(sample(radius, crest + period / 2)).toBeLessThan(0.4);
    expect(sample(radius, Math.PI - 1e-8)).toBeCloseTo(sample(radius, -Math.PI + 1e-8), 5);
  }
});

it('tapers the barleycorn relief towards the tips and offsets adjacent columns', () => {
  const sample = (x: number, y: number) => dialPatternHeight('guilloche-barley', x, y);
  expect(sample(0, 0)).toBeCloseTo(sample(0.81, 0.875));
  expect(sample(0, 0.6)).toBeGreaterThan(sample(0.81, 0));
  expect(sample(0.27, 0)).toBeGreaterThan(sample(0.27, 0.5));
  expect(sample(0.27, 0.5)).toBe(0.08);
});

it('forms rounded scallops around the dial centre with continuous joins', () => {
  const sample = (r: number, a: number) =>
    dialPatternHeight('guilloche-scallops', r * Math.cos(a), r * Math.sin(a));
  const period = (Math.PI * 2) / 44;
  const crest = (10 + 0.57 + 0.5) * 0.7;
  expect(sample(0, 0)).toBe(0.5);
  expect(sample(crest, 0)).toBeCloseTo(0.91);
  expect(sample(crest, period / 2)).toBeLessThan(0.2);
  expect(sample(crest - 0.35, period / 2)).toBeCloseTo(0.91);
  expect(sample(crest, period / 4)).toBeCloseTo(sample(crest, -period / 4));
  expect(sample(crest, period / 2 - 1e-8)).toBeCloseTo(sample(crest, period / 2 + 1e-8), 6);
  expect(sample(crest, Math.PI)).toBeCloseTo(sample(crest, -Math.PI), 10);
});

it('keeps the scallop texture centred on the main dial when small seconds moves', () => {
  vi.spyOn(textures, 'radialOcclusionTexture').mockReturnValue(new THREE.CanvasTexture());
  const lib = new MaterialLibrary();
  const config = defaultConfig();
  config.dial.texture = 'guilloche-scallops';
  const { normalMap } = lib.dial(config);
  expect(normalMap).toBeTruthy();
  for (const position of ['6h', '9h']) {
    config.complications = [{ type: 'small-seconds', position }];
    expect(lib.dial(config).normalMap).toBe(normalMap);
  }
  lib.dispose();
});

it.each(DIAL_PATTERN_FINISHES)(
  '%s: colourable material on all shapes, maps shared by colours and fitted to size',
  (finish) => {
    // AO needs a canvas. Pattern pixels and physical materials are exercised directly in Node.
    const ao = new THREE.CanvasTexture();
    vi.spyOn(textures, 'radialOcclusionTexture').mockReturnValue(ao);
    vi.spyOn(textures, 'radialAnisotropyTexture').mockReturnValue(new THREE.CanvasTexture());
    const lib = new MaterialLibrary();
    const config = defaultConfig();
    config.dial.texture = finish;
    config.dial.gloss = REFERENCE_GLOSS[finish];
    config.dial.color = '#3570A1';
    const material = lib.dial(config);
    expect(material.color.getHexString()).toBe('3570a1');
    expect(material.normalMap).toBeTruthy();
    expect(material.roughnessMap).toBeTruthy();
    if (finish === 'leather') {
      expect(material.metalness).toBe(0);
      expect(material.clearcoat).toBe(0);
    }
    if (finish === 'circular-brushed') {
      expect(material.anisotropy).toBeGreaterThan(0);
      expect(material.anisotropyMap).toBeTruthy();
    }
    config.dial.color = '#D8B681';
    const warm = lib.dial(config);
    expect(warm).not.toBe(material);
    expect(warm.normalMap).toBe(material.normalMap);
    expect(warm.roughnessMap).toBe(material.roughnessMap);
    expect(warm.color.getHexString()).toBe('d8b681');
    for (const shape of CASE_SHAPES) {
      config.case.shape = config.dial.shape = shape;
      Object.assign(config.case, proportionsForDiameter(22));
      const small = lib.dial(config);
      Object.assign(config.case, proportionsForDiameter(48));
      const large = lib.dial(config);
      expect(large.normalMap).not.toBe(small.normalMap);
      expect((large.normalMap as THREE.DataTexture).image.width).toBe(512);
    }
    lib.dispose();
  },
);

it('forms pointed spiral facets with a closed angular seam and a smooth centre', () => {
  const sample = (radius: number, angle: number) =>
    dialPatternHeight(
      'guilloche-spiral-diamonds',
      radius * Math.cos(angle),
      radius * Math.sin(angle),
    );
  const period = (Math.PI * 2) / 48;
  const radius = 4.2;
  const apexAngle = period * (0.5 - 0.5 * radius);
  expect(sample(radius, apexAngle)).toBeCloseTo(1, 10);
  expect(sample(radius, apexAngle + period / 4)).toBeCloseTo(0.5, 10);
  expect(sample(radius, apexAngle - period / 4)).toBeCloseTo(0.5, 10);
  expect(sample(0, 0)).toBe(0.5);
  for (const r of [2.4, 6.3, 11.2]) {
    expect(sample(r, 0.27)).toBeCloseTo(sample(r, 0.27 + period), 10);
    expect(sample(r, Math.PI - 1e-8)).toBeCloseTo(sample(r, -Math.PI + 1e-8), 5);
  }
});

// Azurage is offered directly in the mini-dial texture chooser.
it.each(DIAL_PATTERN_FINISHES.filter((finish) => finish !== 'azure'))(
  '%s: catalog, old wire identifiers, custom colour and ambience remain consistent',
  (finish) => {
    const catalog = parseCatalog(rawCatalog);
    expect(
      catalog.rows.find((r) => r.id === 'dial-texture')!.variants.some((v) => v.value === finish),
    ).toBe(true);
    const config = defaultConfig();
    config.dial.texture = finish;
    config.dial.color = '#213FAC';
    expect(decodeConfigHash(encodeConfigHash(config), catalog)).toEqual({ config, notice: '' });
    expect(hasIntrinsicColor(config.dial)).toBe(false);
    for (const color of ['#213FAC', '#EDE4D1']) {
      const ambience = ambienceFor({ finish, color });
      expect(ambience.key).toBe(`${finish}:${color}`);
      expect(ambience.layers).not.toContain('undefined');
      expect(ambience.drift).toBe(false);
    }
  },
);
