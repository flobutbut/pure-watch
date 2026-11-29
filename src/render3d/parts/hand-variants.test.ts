import * as THREE from 'three';
import { expect, it } from 'vitest';
import rawCatalog from '../../data/catalog.json';
import { defaultConfig } from '../../core/config/defaults';
import { decodeConfigHash, encodeConfigHash } from '../../core/config/url';
import { decodeLinkPayload } from '../../core/config/link-codec';
import { parseCatalog } from '../../core/catalog/load';
import { CASE_SHAPES } from '../../core/geometry/case-shape';
import { proportionsForDiameter, watchDimensions } from '../../core/geometry/dimensions';
import { applyVariant, variantIndexFromConfig } from '../../core/nav/selection';
import { MaterialLibrary } from '../materials';
import { buildHands, HAND_SETS, SECOND_STYLES } from './hands';

const additions = ['spear', 'pencil', 'spade', 'art-deco', 'skeleton', 'cathedral', 'oblong'];
const newSeconds = ['baton', 'diamond', 'teardrop', 'ring-tail', 'lightning'];
const catalog = parseCatalog(rawCatalog);
it('sans trotteuse conserve heures, minutes et cache-pivot sans géométrie de seconde', () => {
  const config = defaultConfig();
  config.hands.second.style = 'none';
  const lib = new MaterialLibrary();
  const hands = buildHands(config, watchDimensions(config), lib, true, false, true);
  expect(hands.seconds.children).toHaveLength(0);
  expect(hands.group.getObjectByName('hour-blade')).toBeDefined();
  expect(hands.group.getObjectByName('minute-blade')).toBeDefined();
  expect(hands.group.getObjectByName('pivot-cap')).toBeDefined();
  expect(() => hands.setAngles({ hour: 30, minute: 90, second: 180 })).not.toThrow();
  dispose(hands.group);
  lib.dispose();
});
function dispose(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
}

it('exposes every built geometry in the catalog and preserves previous wire identifiers', () => {
  expect(
    catalog.rows
      .find((r) => r.id === 'hands')!
      .variants.map((v) => v.id)
      .sort(),
  ).toEqual([...HAND_SETS].sort());
  expect(
    catalog.rows
      .find((r) => r.id === 'seconds')!
      .variants.map((v) => v.id)
      .sort(),
  ).toEqual([...SECOND_STYLES].sort());
  const previous = decodeConfigHash(
    `#v1.${btoa(JSON.stringify({ I: 6, L: 5 })).replace(/=+$/, '')}`,
    catalog,
  );
  expect(previous.config.hands.set).toBe('syringe');
  expect(previous.config.hands.second.style).toBe('triangle');
  for (const [index, set] of additions.entries()) {
    const config = defaultConfig();
    config.hands.set = set;
    config.hands.second.style = newSeconds[index % newSeconds.length]!;
    config.hands.material = 'lacquer';
    config.hands.color = '#1C50B9';
    config.hands.second.color = 'match';
    const encoded = encodeConfigHash(config);
    expect(decodeLinkPayload(encoded)!.I).toBe(index + 7);
    expect(decodeConfigHash(encoded, catalog)).toEqual({ config, notice: '' });
  }
});

it('applique le jeu oblong à la trotteuse visible et le conserve dans le lien', () => {
  const row = catalog.rows.find((r) => r.id === 'hands')!;
  const seconds = catalog.rows.find((r) => r.id === 'seconds')!;
  const oblong = row.variants.findIndex((v) => v.id === 'oblong');
  const config = defaultConfig();
  config.hands.hour.style = 'leaf';
  config.hands.minute.style = 'baton';
  config.hands.second = { style: 'counterweight', counterweight: true, color: '#CB402E' };

  const chosen = applyVariant(config, row, oblong);
  expect(chosen.hands).toMatchObject({
    set: 'oblong',
    hour: { style: 'match' },
    minute: { style: 'match' },
    second: { style: 'oblong', counterweight: false, color: '#CB402E' },
  });
  expect(seconds.variants[variantIndexFromConfig(seconds, chosen)]?.id).toBe('oblong');
  const encoded = encodeConfigHash(chosen);
  expect(decodeLinkPayload(encoded)).toMatchObject({ I: 13, L: 12 });
  expect(decodeConfigHash(encoded, catalog)).toEqual({ config: chosen, notice: '' });

  config.hands.second = { ...config.hands.second, style: 'none', counterweight: false };
  expect(applyVariant(config, row, oblong).hands.second.style).toBe('none');
});

it('arrondit les deux extrémités des trois aiguilles oblongues', () => {
  const config = defaultConfig();
  config.hands.set = config.hands.second.style = 'oblong';
  const d = watchDimensions(config);
  const k = d.dialSafeRadius / 20;
  const lib = new MaterialLibrary();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const hands = buildHands(config, d, lib, true, false, true);
  for (const [root, name, start, end, radius] of [
    [hands.group, 'hour-blade', -2 * k, d.hands.hour, 0.91 * k],
    [hands.group, 'minute-blade', -2 * k, d.hands.minute, 0.91 * k * 0.78],
    [hands.seconds, 'second-blade', -d.hands.secondTail * 0.7, d.hands.second, 0.3 * k],
  ] as const) {
    const blade = root.getObjectByName(name) as THREE.Mesh;
    const mesh = new THREE.Mesh(blade.geometry, material);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, 0, -1));
    const hits = (x: number, y: number) => {
      ray.ray.origin.set(x, y, 5);
      return ray.intersectObject(mesh).length > 0;
    };
    expect(hits(radius * 0.8, (start + end) / 2), name).toBe(true);
    for (const y of [start + radius * 0.13, end - radius * 0.13]) {
      expect(hits(radius * 0.2, y), name).toBe(true);
      expect(hits(radius * 0.8, y), name).toBe(false);
    }
  }
  dispose(hands.group);
  dispose(hands.seconds);
  material.dispose();
  lib.dispose();
});

it.each(CASE_SHAPES)(
  '%s: new hands and every second hand stay inside the inscribed circle at 22 / 40 / 48 mm',
  (shape) => {
    const lib = new MaterialLibrary();
    for (const diameter of [22, 40, 48])
      for (const [index, second] of SECOND_STYLES.filter((style) => style !== 'none').entries()) {
        const config = defaultConfig();
        config.case.shape = config.dial.shape = shape;
        Object.assign(config.case, proportionsForDiameter(diameter));
        config.hands.set = additions[index % additions.length]!;
        config.hands.second.style = second;
        config.hands.material = 'lacquer';
        config.hands.color = '#1C50B9';
        config.hands.second.color = 'match';
        const original = structuredClone(config);
        const d = watchDimensions(config);
        const hands = buildHands(config, d, lib, true, false, true);
        const root = new THREE.Group();
        root.add(hands.group, hands.seconds);
        for (const angle of [0, 47, 135, 280]) {
          hands.setAngles({ hour: angle, minute: angle + 90, second: angle + 180 });
          root.updateMatrixWorld(true);
          const point = new THREE.Vector3();
          root.traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            const p = o.geometry.getAttribute('position');
            for (let i = 0; i < p.count; i += 11) {
              point.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
              expect(point.toArray().every(Number.isFinite)).toBe(true);
              expect(Math.hypot(point.x, point.y)).toBeLessThan(d.dialSafeRadius);
            }
          });
        }
        root.updateMatrixWorld(true);
        const hour = new THREE.Box3().setFromObject(root.getObjectByName('hour-blade')!);
        const minute = new THREE.Box3().setFromObject(root.getObjectByName('minute-blade')!);
        const sec = new THREE.Box3().setFromObject(root.getObjectByName('second-blade')!);
        expect(minute.min.z - hour.max.z).toBeGreaterThan(0.045);
        expect(sec.min.z - minute.max.z).toBeGreaterThan(0.045);
        expect(config).toEqual(original);
        dispose(root);
      }
    lib.dispose();
  },
);

it.each(['skeleton', 'cathedral'])(
  '%s: cut-outs are open and their surrounding plate is solid at every size',
  (set) => {
    const lib = new MaterialLibrary();
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    for (const diameter of [22, 40, 48]) {
      const config = defaultConfig();
      Object.assign(config.case, proportionsForDiameter(diameter));
      config.hands.set = set;
      const d = watchDimensions(config),
        k = d.dialSafeRadius / 20;
      const hands = buildHands(config, d, lib, true, false, true);
      for (const [name, length, slim] of [
        ['hour-blade', d.hands.hour, 1],
        ['minute-blade', d.hands.minute, 0.78],
      ] as const) {
        const blade = hands.group.getObjectByName(name) as THREE.Mesh;
        const mesh = new THREE.Mesh(blade.geometry, material);
        mesh.updateMatrixWorld(true);
        for (const [fraction, wall] of set === 'skeleton'
          ? [[0.4, 0.73]]
          : [
              [0.28, 0.72],
              [0.56, 0.48],
              [0.77, 0.8],
            ]) {
          const ray = new THREE.Raycaster(
            new THREE.Vector3(0, length * fraction!, 5),
            new THREE.Vector3(0, 0, -1),
          );
          expect(ray.intersectObject(mesh), `${set}/${diameter}/${name}/${fraction}`).toHaveLength(
            0,
          );
          ray.ray.origin.x = wall! * k * slim;
          expect(ray.intersectObject(mesh).length).toBeGreaterThan(0);
        }
      }
      dispose(hands.group);
      dispose(hands.seconds);
    }
    material.dispose();
    lib.dispose();
  },
);

it('the pierced counterweight has an open eye and a continuous connection to the stem', () => {
  const config = defaultConfig();
  config.hands.second.style = 'ring-tail';
  const d = watchDimensions(config),
    k = d.dialSafeRadius / 20;
  const lib = new MaterialLibrary();
  const hands = buildHands(config, d, lib, true, false, true);
  const geometry = (hands.seconds.getObjectByName('second-blade') as THREE.Mesh).geometry;
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.updateMatrixWorld(true);
  const y = -d.hands.secondTail * 0.7;
  const ray = new THREE.Raycaster(new THREE.Vector3(0, y, 5), new THREE.Vector3(0, 0, -1));
  expect(ray.intersectObject(mesh)).toHaveLength(0);
  ray.ray.origin.x = 0.75 * k;
  expect(ray.intersectObject(mesh).length).toBeGreaterThan(0);
  ray.ray.origin.set(0, y + 0.95 * k, 5);
  expect(ray.intersectObject(mesh).length).toBeGreaterThan(0);
  dispose(hands.group);
  dispose(hands.seconds);
  material.dispose();
  lib.dispose();
});
