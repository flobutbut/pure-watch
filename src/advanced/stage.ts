/**
 * Scène 3D du mode avancé : la montre de la configuration, une caméra que l'on tourne, la
 * transparence des éléments non sélectionnés et l'enveloppe du mouvement en filaire.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { handAngles, POSTER_TIME } from '../core/clock/angles';
import type { WatchConfig } from '../core/config/types';
import { MOVEMENTS } from '../core/movement/movements';
import { studioEnvironment, studioScene } from '../render3d/environment';
import { MaterialLibrary } from '../render3d/materials';
import { buildWatch, LAYERS, type Layer, type WatchModel } from '../render3d/watch';
import { prepareEnvelope } from '../render3d/envelope-client';
import type { Verdict } from './bench';

import { ENVELOPE_COLORS, GHOST_OPACITY } from './look';

const DEG = Math.PI / 180;
/** Jeu entre le dessous du cadran et le haut du calibre (pieds de cadran). */
const DIAL_FEET_MM = 0.4;

export class AdvancedStage {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(28, 1, 1, 4000);
  private readonly controls: OrbitControls;
  private readonly observer: ResizeObserver;
  private library: MaterialLibrary | null = null;
  private night = false;
  private readonly retired: MaterialLibrary[] = [];
  private model: WatchModel | null = null;
  private envelope: THREE.Group | null = null;
  private focus: readonly Layer[] | null = null;
  private envelopeState: { movement: string; verdict: Verdict } | null = null;
  /** Matières d'origine, et leurs doubles transparents. */
  private readonly originals = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private readonly ghosts = new Map<THREE.Material, THREE.Material>();
  private building = 0;
  private dirty = true;
  private frame = 0;
  private disposed = false;

  /** Miniature : impression du cadran en petit (moins à dessiner et à envoyer au GPU). */
  private readonly printSize: number | undefined;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Miniature : pas de caméra à tourner, rendu plus léger. */
    interactive = true,
  ) {
    this.printSize = interactive ? undefined : 512;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, interactive ? 2 : 1.5));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.scene.environment = studioEnvironment(this.renderer, studioScene());
    const key = new THREE.DirectionalLight('#ffffff', 1.1);
    key.position.set(-30, 50, 60);
    this.scene.add(key);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.zoomSpeed = 0.6;
    this.controls.minDistance = 40;
    this.controls.maxDistance = 320;
    this.controls.enabled = interactive;
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.setView(24, 26);

    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(canvas);
    this.fit();
    this.frame = requestAnimationFrame(this.loop);
  }

  /** Point de vue : azimut et élévation en degrés, à distance fixe. */
  setView(azimuth: number, elevation: number, distance = 120): void {
    const az = azimuth * DEG;
    const el = elevation * DEG;
    this.camera.position.set(
      distance * Math.sin(az) * Math.cos(el),
      distance * Math.sin(el),
      distance * Math.cos(az) * Math.cos(el),
    );
    this.controls.target.set(0, 0, 0);
    this.controls.update();
    this.dirty = true;
  }

  /** Reconstruit la montre ; les appels rapprochés ne gardent que la dernière configuration. */
  async setConfig(config: WatchConfig): Promise<void> {
    const ticket = ++this.building;
    // L'enveloppe du boîtier (le calcul le plus lourd) se prépare dans un worker, comme
    // dans le configurateur : la page continue de répondre pendant ce temps.
    const envelope = await prepareEnvelope(config);
    if (this.disposed || ticket !== this.building) return;
    // Une seule bibliothèque de matières tant que le mode nuit ne change pas : ses matières
    // (et leurs doubles transparents) servent d'une reconstruction à l'autre.
    if (!this.library || this.night !== config.view.night) {
      this.retired.push(...(this.library ? [this.library] : []));
      this.library = new MaterialLibrary(true, config.view.night);
      this.night = config.view.night;
    }
    const library = this.library;
    const model = buildWatch(config, library, {
      quality: 'fallback',
      live: true,
      envelope,
      printSize: this.printSize,
    });
    await model.ready;
    if (this.disposed || ticket !== this.building) {
      model.dispose();
      return;
    }
    model.setAngles(handAngles(POSTER_TIME, 0));
    model.setBezelAngle(config.bezel.angleDeg ?? 0);
    // Matières en place (doubles transparents compris), puis shaders compilés en parallèle
    // avant le premier affichage : la première image ne fige plus la page.
    // Les doubles transparents d'abord : sélectionner un élément ensuite ne compile plus rien.
    this.applyFocus(model, []);
    await this.renderer.compileAsync(model.root, this.camera, this.scene).catch(() => undefined);
    this.applyFocus(model);
    await this.renderer.compileAsync(model.root, this.camera, this.scene).catch(() => undefined);
    if (this.disposed || ticket !== this.building) {
      model.dispose();
      return;
    }
    this.model?.dispose();
    for (const old of this.retired.splice(0)) old.dispose();
    this.model = model;
    this.scene.add(model.root);
    this.dirty = true;
  }

  /** Calques mis en avant ; les autres passent en transparence. null : toute la montre. */
  setFocus(layers: readonly Layer[] | null): void {
    this.focus = layers;
    this.applyFocus();
  }

  /** Enveloppe filaire du mouvement : verte s'il passe, rouge sinon, absente sans cotes. */
  setEnvelope(movementId: string, verdict: Verdict): void {
    const same =
      this.envelopeState?.movement === movementId && this.envelopeState.verdict === verdict;
    if (same) return;
    this.envelopeState = { movement: movementId, verdict };
    if (this.envelope) {
      this.scene.remove(this.envelope);
      this.envelope.traverse((o) => {
        if (o instanceof THREE.Line) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      this.envelope = null;
    }
    const movement = MOVEMENTS[movementId];
    if (movement?.diameterMm && movement.heightMm) {
      this.envelope = envelopeWire(
        movement.diameterMm / 2,
        movement.heightMm,
        ENVELOPE_COLORS[verdict],
      );
      this.scene.add(this.envelope);
    }
    this.dirty = true;
  }

  /** Orbite et zoom à la souris, sans déplacement latéral (pour la miniature). */
  setOrbit(enabled: boolean): void {
    this.controls.enabled = enabled;
    this.controls.enablePan = false;
  }

  /** Calque sous le pointeur (coordonnées dans le canvas), le verre mis à part. */
  pick(x: number, y: number): Layer | null {
    if (!this.model) return null;
    const pointer = new THREE.Vector2(
      (x / this.canvas.clientWidth) * 2 - 1,
      -(y / this.canvas.clientHeight) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const candidates = LAYERS.filter((layer) => layer !== 'crystal').map(
      (layer) => this.model!.layers[layer],
    );
    for (const hit of ray.intersectObjects(candidates, true)) {
      let object: THREE.Object3D | null = hit.object;
      while (object && !candidates.includes(object)) object = object.parent;
      const layer = LAYERS.find((l) => this.model!.layers[l] === object);
      if (layer) return layer;
    }
    return null;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    this.model?.dispose();
    this.library?.dispose();
    for (const ghost of this.ghosts.values()) ghost.dispose();
    this.renderer.dispose();
  }

  private applyFocus(model = this.model, focus = this.focus): void {
    if (!model) return;
    for (const layer of LAYERS) {
      const ghosted = focus !== null && !focus.includes(layer);
      model.layers[layer].traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        if (!this.originals.has(object)) this.originals.set(object, object.material);
        const original = this.originals.get(object)!;
        object.material = ghosted
          ? Array.isArray(original)
            ? original.map((m) => this.ghost(m))
            : this.ghost(original)
          : original;
      });
    }
    this.dirty = true;
  }

  private ghost(material: THREE.Material): THREE.Material {
    let ghost = this.ghosts.get(material);
    if (!ghost) {
      ghost = material.clone();
      ghost.transparent = true;
      ghost.opacity = GHOST_OPACITY * (material.transparent ? material.opacity : 1);
      ghost.depthWrite = false;
      if ('transmission' in ghost) (ghost as THREE.MeshPhysicalMaterial).transmission = 0;
      this.ghosts.set(material, ghost);
    }
    return ghost;
  }

  private fit(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private readonly loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  };
}

/** Cylindre en tirets : deux cercles et quatre génératrices, toujours visibles par-dessus. */
function envelopeWire(radius: number, height: number, color: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'movement-envelope';
  const material = () =>
    new THREE.LineDashedMaterial({ color, dashSize: 1.1, gapSize: 0.8, depthTest: false });
  const top = -DIAL_FEET_MM;
  const bottom = top - height;
  const circle = (z: number) => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      points.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a), z));
    }
    return points;
  };
  const lines = [circle(top), circle(bottom)];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const x = radius * Math.cos(a);
    const y = radius * Math.sin(a);
    lines.push([new THREE.Vector3(x, y, top), new THREE.Vector3(x, y, bottom)]);
  }
  lines.push([new THREE.Vector3(0, 0, top + 0.6), new THREE.Vector3(0, 0, bottom)]);
  for (const points of lines) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material());
    line.computeLineDistances();
    line.renderOrder = 1000;
    group.add(line);
  }
  return group;
}
