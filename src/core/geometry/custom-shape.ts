/**
 * Contour de boîtier dessiné (mode avancé) : des nœuds de Bézier partis d'une forme
 * prédéfinie. Leur nombre est fixé par la forme de départ ; seules leurs positions et leurs
 * tangentes changent. Le contour doit rester « étoilé » autour du centre (chaque rayon ne le
 * coupe qu'une fois) : il se décrit alors, comme les formes prédéfinies, par son rayon relatif
 * ρ(θ), et toute la géométrie (carrure, cornes, cadran, 3D) le suit sans autre changement.
 *
 * Coordonnées normalisées : 1 = rayon annoncé (diamètre / 2), x vers 3 h, y vers 12 h.
 */
import type { CaseConfig, CaseOutline, OutlineNode, WatchConfig } from '../config/types';
import { CASE_SHAPES, registerShape, shapeRadius } from './case-shape';

export type { CaseOutline, OutlineNode };

/** Échantillons de la table ρ(θ) sur un tour. */
const TABLE = 1440;
const SEGMENT_STEPS = 48;
/** Rayon relatif admis : le contour ne s'effondre pas ni ne déborde démesurément. */
export const RADIUS_RANGE = { min: 0.45, max: 1.7 } as const;

const round = (value: number) => Math.round(value * 1e4) / 1e4;
const PRESET_BASES: readonly string[] = CASE_SHAPES;

/** Nœuds d'une forme prédéfinie : huit, aux angles où la forme se lit le mieux. */
const presets = new Map<string, CaseOutline>();

export function outlineFromPreset(shape: string): CaseOutline {
  const known = presets.get(shape);
  if (known) return structuredClone(known);
  const outline = presetOutline(shape);
  presets.set(shape, outline);
  return structuredClone(outline);
}

function presetOutline(shape: string): CaseOutline {
  // L'octogone a des pans droits : ses nœuds sont les coins, sans tangentes.
  const corners = shape === 'octagon';
  const count = 8;
  const step = (Math.PI * 2) / count;
  const offset = corners ? step / 2 : 0;
  const point = (theta: number): [number, number] => {
    const r = shapeRadius(shape, theta);
    return [r * Math.cos(theta), r * Math.sin(theta)];
  };
  const thetas = Array.from({ length: count }, (_, k) => offset + k * step);
  const positions = thetas.map(point);
  // Direction de la tangente en chaque nœud.
  const tangents = thetas.map((theta) => {
    const h = 1e-4;
    const [x1, y1] = point(theta + h);
    const [x0, y0] = point(theta - h);
    const l = Math.hypot(x1 - x0, y1 - y0);
    return [(x1 - x0) / l, (y1 - y0) / l] as const;
  });
  // Longueur des poignées : ajustée segment par segment sur la forme d'origine.
  const out: number[] = [];
  const into: number[] = [];
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    if (corners) {
      out[i] = 0;
      into[j] = 0;
      continue;
    }
    const [la, lb] = fitSegment(
      positions[i]!,
      tangents[i]!,
      positions[j]!,
      tangents[j]!,
      Array.from({ length: 11 }, (_, k) => point(thetas[i]! + ((k + 1) / 12) * step)),
    );
    out[i] = la;
    into[j] = lb;
  }
  const nodes = positions.map(([x, y], i) => {
    const [tx, ty] = tangents[i]!;
    return [x, y, x - tx * into[i]!, y - ty * into[i]!, x + tx * out[i]!, y + ty * out[i]!].map(
      round,
    ) as OutlineNode;
  });
  return {
    base: PRESET_BASES.includes(shape) ? shape : 'round',
    nodes,
    symmetry: { vertical: true, horizontal: true },
  };
}

/** Longueurs de poignées qui collent au mieux aux points visés (recherche sur une grille). */
function fitSegment(
  a: readonly [number, number],
  ta: readonly [number, number],
  b: readonly [number, number],
  tb: readonly [number, number],
  targets: readonly [number, number][],
): [number, number] {
  const chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let best: [number, number] = [chord / 3, chord / 3];
  let bestError = Infinity;
  const STEPS = 24;
  for (let i = 1; i <= STEPS; i++)
    for (let j = 1; j <= STEPS; j++) {
      const la = (i / STEPS) * chord * 0.75;
      const lb = (j / STEPS) * chord * 0.75;
      const c1 = [a[0] + ta[0] * la, a[1] + ta[1] * la];
      const c2 = [b[0] - tb[0] * lb, b[1] - tb[1] * lb];
      const curve: [number, number][] = [];
      for (let s = 0; s <= 32; s++) {
        const t = s / 32;
        const u = 1 - t;
        curve.push([
          u * u * u * a[0] + 3 * u * u * t * c1[0]! + 3 * u * t * t * c2[0]! + t * t * t * b[0],
          u * u * u * a[1] + 3 * u * u * t * c1[1]! + 3 * u * t * t * c2[1]! + t * t * t * b[1],
        ]);
      }
      let error = 0;
      for (const [x, y] of targets) {
        let nearest = Infinity;
        for (const [cx, cy] of curve) nearest = Math.min(nearest, Math.hypot(cx - x, cy - y));
        error = Math.max(error, nearest);
      }
      if (error < bestError) {
        bestError = error;
        best = [la, lb];
      }
    }
  return best;
}

/** Points du contour, segment par segment (sens trigonométrique). */
export function samplePath(
  nodes: readonly OutlineNode[],
  steps = SEGMENT_STEPS,
): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i]!;
    const b = nodes[(i + 1) % nodes.length]!;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      const w0 = u * u * u;
      const w1 = 3 * u * u * t;
      const w2 = 3 * u * t * t;
      const w3 = t * t * t;
      points.push([
        w0 * a[0] + w1 * a[4] + w2 * b[2] + w3 * b[0],
        w0 * a[1] + w1 * a[5] + w2 * b[3] + w3 * b[1],
      ]);
    }
  }
  return points;
}

/**
 * Table ρ(θ) du contour, ou null s'il n'est pas étoilé autour du centre (un rayon le
 * couperait deux fois) ou sort des rayons admis.
 */
export function radiusTable(nodes: readonly OutlineNode[]): Float64Array | null {
  const points = samplePath(nodes);
  const turn = Math.PI * 2;
  const polar: [number, number][] = [];
  let previous = Math.atan2(points[0]![1], points[0]![0]);
  let unwrapped = previous;
  for (const [x, y] of points) {
    const r = Math.hypot(x, y);
    if (r < RADIUS_RANGE.min || r > RADIUS_RANGE.max) return null;
    const angle = Math.atan2(y, x);
    let delta = angle - previous;
    if (delta > Math.PI) delta -= turn;
    if (delta < -Math.PI) delta += turn;
    // Le contour tourne toujours dans le même sens autour du centre.
    if (polar.length && delta <= 0) return null;
    unwrapped += polar.length ? delta : 0;
    previous = angle;
    polar.push([unwrapped, r]);
  }
  const total = polar.at(-1)![0] - polar[0]![0];
  if (total > turn || total < turn * 0.9) return null;
  const table = new Float64Array(TABLE);
  let j = 0;
  const start = polar[0]![0];
  const at = (k: number) => {
    const p = polar[k % polar.length]!;
    return [p[0] + Math.floor(k / polar.length) * turn, p[1]] as const;
  };
  for (let i = 0; i < TABLE; i++) {
    let theta = (i / TABLE) * turn;
    while (theta < start) theta += turn;
    while (at(j + 1)[0] < theta) j++;
    while (j > 0 && at(j)[0] > theta) j--;
    const [t0, r0] = at(j);
    const [t1, r1] = at(j + 1);
    const k = t1 === t0 ? 0 : (theta - t0) / (t1 - t0);
    table[i] = r0 + (r1 - r0) * k;
  }
  return table;
}

/** Clé de forme d'un contour : courte, stable, et valide comme identifiant de forme. */
export function outlineKey(outline: CaseOutline): string {
  const text = JSON.stringify(outline.nodes);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `outline-${hash.toString(36)}`;
}

export const isOutlineShape = (shape: string) => shape.startsWith('outline-');

/**
 * Enregistre le contour de la montre et renvoie sa clé de forme, ou null s'il est invalide.
 * À appeler partout où une configuration arrive (lien, worker, édition).
 */
const registered = new WeakMap<CaseOutline, string | null>();

export function registerOutline(outline: CaseOutline | undefined): string | null {
  if (!outline) return null;
  if (registered.has(outline)) return registered.get(outline)!;
  const key = computeRegistration(outline);
  registered.set(outline, key);
  return key;
}

function computeRegistration(outline: CaseOutline): string | null {
  const table = radiusTable(outline.nodes);
  if (!table) return null;
  const key = outlineKey(outline);
  registerShape(key, table);
  return key;
}

/** La configuration avec son contour dessiné enregistré (même objet si rien à faire). */
export function withRegisteredOutline(config: WatchConfig): WatchConfig {
  const outline = config.case.outline;
  if (!outline) return config;
  const key = registerOutline(outline);
  if (key === config.case.shape) return config;
  const { outline: dropped, ...rest } = config.case;
  void dropped;
  // Contour invalide : la montre reprend sa forme de départ.
  const next: CaseConfig = key ? { ...config.case, shape: key } : { ...rest, shape: outline.base };
  return { ...config, case: next };
}

/** La montre avec ce contour dessiné. */
export function withOutline(config: WatchConfig, outline: CaseOutline): WatchConfig {
  const key = registerOutline(outline);
  if (!key) return config;
  return { ...config, case: { ...config.case, outline, shape: key } };
}

/** La forme prédéfinie d'où part le contour de la montre. */
export function outlineOf(config: WatchConfig): CaseOutline {
  return config.case.outline && isOutlineShape(config.case.shape)
    ? config.case.outline
    : outlineFromPreset(config.case.shape);
}

type Mirror = { map: (x: number, y: number) => [number, number]; reverses: boolean };

const MIRRORS = {
  vertical: { map: (x: number, y: number) => [-x, y], reverses: true },
  horizontal: { map: (x: number, y: number) => [x, -y], reverses: true },
  both: { map: (x: number, y: number) => [-x, -y], reverses: false },
} satisfies Record<string, Mirror>;

function mirrored(node: OutlineNode, mirror: Mirror): OutlineNode {
  const [x, y] = mirror.map(node[0], node[1]);
  const into = mirror.map(node[2], node[3]);
  const out = mirror.map(node[4], node[5]);
  // Un miroir inverse le sens de parcours : poignées entrante et sortante s'échangent.
  return mirror.reverses ? [x, y, ...out, ...into] : [x, y, ...into, ...out];
}

const mean = (a: OutlineNode, b: OutlineNode) => a.map((v, i) => (v + b[i]!) / 2) as OutlineNode;

/**
 * Le contour avec le nœud `index` remplacé, et ses symétriques mis à jour. Les nœuds des
 * formes prédéfinies sont répartis à pas régulier : le symétrique d'un nœud se trouve par
 * son rang. Un nœud sur l'axe de symétrie y reste, avec des poignées symétriques.
 */
export function editNode(outline: CaseOutline, index: number, node: OutlineNode): CaseOutline {
  const n = outline.nodes.length;
  const step = (Math.PI * 2) / n;
  const offset = outline.base === 'octagon' ? 0.5 : 0;
  const nodes = outline.nodes.map((v) => [...v] as OutlineNode);
  const mod = (k: number) => ((k % n) + n) % n;
  const { vertical, horizontal } = outline.symmetry;
  const partners: [number, Mirror][] = [];
  if (vertical)
    partners.push([mod(Math.round(Math.PI / step - 2 * offset) - index), MIRRORS.vertical]);
  if (horizontal) partners.push([mod(Math.round(-2 * offset) - index), MIRRORS.horizontal]);
  if (vertical && horizontal) partners.push([mod(index + n / 2), MIRRORS.both]);
  let edited = node;
  // Sur un axe, le nœud est ramené à mi-chemin de son image : il reste sur l'axe.
  for (const [j, mirror] of partners)
    if (j === index) edited = mean(edited, mirrored(edited, mirror));
  nodes[index] = edited;
  for (const [j, mirror] of partners) if (j !== index) nodes[j] = mirrored(edited, mirror);
  return { ...outline, nodes };
}
