/**
 * Édition des cornes vue de face : des nœuds contraints, posés sur la silhouette que dessine
 * le configurateur, chacun lié à un réglage existant (longueur, largeur, effilement, galbe,
 * arrondi de pointe, raccord au boîtier). Les quatre cornes sont identiques : un nœud déplacé
 * entraîne ses trois symétriques. Le bord intérieur reste fixé par la largeur du bracelet.
 *
 * Coordonnées du modèle : x vers 3 h, y vers 12 h.
 */
import { caseConstruction, type CaseConstruction } from '../core/config/case-construction';
import { caseDimensionsError, CASE_DIMENSIONS } from '../core/config/case-dimensions';
import type { WatchConfig } from '../core/config/types';
import { shapeRadius } from '../core/geometry/case-shape';
import { watchDimensions } from '../core/geometry/dimensions';
import { lugPlan } from '../render3d/parts/case-envelope';
import { caseLevels } from '../render3d/parts/levels';
import { surfaceY } from '../render3d/parts/lugs';
import type { NodeId } from './tree';

export type LugControlId =
  'lug-tip' | 'lug-width' | 'lug-taper' | 'lug-swell' | 'lug-round' | 'lug-root';

export interface LugControl {
  id: LugControlId;
  label: string;
  node: NodeId;
  /** Le même nœud sur les quatre cornes. */
  points: [number, number][];
  /** La montre avec le nœud amené au plus près de (x, y), dans les limites de son réglage. */
  apply: (config: WatchConfig, x: number, y: number) => WatchConfig;
}

type Plan = NonNullable<ReturnType<typeof lugPlan>>;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const quad = (x: number, y: number): [number, number][] => [
  [x, y],
  [-x, y],
  [x, -y],
  [-x, -y],
];

function withConstruction(config: WatchConfig, patch: Partial<CaseConstruction>): WatchConfig {
  const construction = { ...caseConstruction(config), ...patch };
  return { ...config, case: { ...config.case, construction } };
}

function planOf(config: WatchConfig): Plan | null {
  if (caseConstruction(config).attachment !== 'lugs') return null;
  try {
    return lugPlan(config, watchDimensions(config));
  } catch {
    return null;
  }
}

/** Valeur du réglage dont le nœud tombe au plus près de la cible. */
function fit(
  config: WatchConfig,
  key: 'lugWidthMm' | 'taper' | 'swell' | 'tipRound' | 'integration',
  range: readonly [number, number],
  distance: (plan: Plan, config: WatchConfig) => number,
  steps = 40,
): WatchConfig {
  let best = config;
  let bestDistance = Infinity;
  for (let i = 0; i <= steps; i++) {
    const value = round(range[0] + ((range[1] - range[0]) * i) / steps);
    const candidate = withConstruction(config, { [key]: value });
    const plan = planOf(candidate);
    if (!plan) continue;
    const d = distance(plan, candidate);
    if (d < bestDistance - 1e-9) {
      bestDistance = d;
      best = candidate;
    }
  }
  return best;
}

/** Hauteur du nœud de largeur : à mi-chemin entre la sortie du boîtier et la pointe. */
function widthY(plan: Plan, config: WatchConfig): number {
  const d = watchDimensions(config);
  const { R } = caseLevels(d);
  const exit = surfaceY(plan.outer, (theta) => R * shapeRadius(config.case.shape, theta));
  const from = Math.min(Math.max(exit, plan.start), plan.taperStart);
  return (from + plan.taperStart) / 2 + (plan.tip - plan.tipRadius - plan.taperStart) * 0.15;
}

const swellY = (plan: Plan) => plan.taperStart + (plan.tip - plan.taperStart) * 0.6;
const cornerY = (plan: Plan) => plan.tip - plan.tipRadius;

/** Point du raccord : là où le congé extérieur rejoint le flanc du boîtier. */
function rootPoint(plan: Plan, config: WatchConfig): [number, number] {
  const d = watchDimensions(config);
  const { R } = caseLevels(d);
  const x = plan.outer + plan.blend;
  return [x, surfaceY(x, (theta) => R * shapeRadius(config.case.shape, theta))];
}

export function lugControls(config: WatchConfig): LugControl[] {
  const plan = planOf(config);
  if (!plan) return [];
  const controls: LugControl[] = [];
  const tipSides = plan.sides(plan.tip);

  controls.push({
    id: 'lug-tip',
    label: 'Longueur des cornes',
    node: 'lugs',
    points: quad((plan.inner + tipSides.outer) / 2, plan.tip),
    apply: (c, _x, y) => {
      const lugToLugMm = round(
        clamp(2 * Math.abs(y), CASE_DIMENSIONS[2].min, CASE_DIMENSIONS[2].max),
        1,
      );
      if (caseDimensionsError(c, { ...c.case, lugToLugMm })) return c;
      return { ...c, case: { ...c.case, lugToLugMm } };
    },
  });

  const yw = widthY(plan, config);
  controls.push({
    id: 'lug-width',
    label: 'Largeur des cornes',
    node: 'lugs',
    points: quad(plan.sides(yw).outer, yw),
    apply: (c, x) =>
      fit(c, 'lugWidthMm', [1.2, 5], (p, k) => Math.abs(p.sides(widthY(p, k)).outer - Math.abs(x))),
  });

  controls.push({
    id: 'lug-taper',
    label: 'Effilement',
    node: 'lugs',
    points: quad(plan.sides(cornerY(plan)).outer, cornerY(plan)),
    apply: (c, x) =>
      fit(c, 'taper', [0, 1], (p) => Math.abs(p.sides(cornerY(p)).outer - Math.abs(x))),
  });

  // Le galbe ne se voit que sur une corne effilée.
  if (plan.outer - tipSides.outer > 0.15)
    controls.push({
      id: 'lug-swell',
      label: 'Galbe',
      node: 'lugs',
      points: quad(plan.sides(swellY(plan)).outer, swellY(plan)),
      apply: (c, x) =>
        fit(c, 'swell', [0, 1], (p) => Math.abs(p.sides(swellY(p)).outer - Math.abs(x))),
    });

  controls.push({
    id: 'lug-round',
    label: 'Arrondi de la pointe',
    node: 'lugs',
    points: quad(tipSides.outer - plan.tipRadius, plan.tip),
    apply: (c, x) =>
      fit(c, 'tipRound', [0, 1], (p) => Math.abs(p.sides(p.tip).outer - p.tipRadius - Math.abs(x))),
  });

  const [rx, ry] = rootPoint(plan, config);
  if (ry > 0)
    controls.push({
      id: 'lug-root',
      label: 'Raccord au boîtier',
      node: 'lugs',
      points: quad(rx, ry),
      apply: (c, x) =>
        fit(c, 'integration', [0, 1], (p, k) => Math.abs(rootPoint(p, k)[0] - Math.abs(x))),
    });
  return controls;
}
