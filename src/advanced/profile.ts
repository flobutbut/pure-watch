/**
 * Édition de la vue de côté : des nœuds contraints, chacun lié à un réglage du boîtier
 * (hauteur, longueur et épaisseur des cornes, début et galbe de la descente). On ne dessine
 * pas une courbe libre : le profil reste celui que le configurateur construit, et chaque
 * nœud ne bouge que dans les limites de son réglage. Contraintes dures : la hauteur ne
 * descend pas sous celle qu'exige le calibre de la montre.
 *
 * Coordonnées du modèle : y vers 12 h, z vers le haut (cadran à z = 0).
 */
import { caseConstruction, type CaseConstruction } from '../core/config/case-construction';
import { caseDimensionsError, CASE_DIMENSIONS } from '../core/config/case-dimensions';
import type { WatchConfig } from '../core/config/types';
import { watchDimensions } from '../core/geometry/dimensions';
import { minThicknessMm } from '../core/movement/compatibility';
import { MOVEMENTS } from '../core/movement/movements';
import { lugLayout } from '../render3d/parts/lugs';
import type { NodeId } from './tree';

export type ProfileControlId = 'height' | 'tip' | 'underside' | 'descent' | 'dome';

export interface ProfileControl {
  id: ProfileControlId;
  label: string;
  node: NodeId;
  /** Positions du nœud (les cornes de 12 h et 6 h vont par paire). */
  points: [number, number][];
  /** La montre avec le nœud amené au plus près de (y, z), dans les limites de son réglage. */
  apply: (config: WatchConfig, y: number, z: number) => WatchConfig;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pair = (y: number, z: number): [number, number][] => [
  [y, z],
  [-y, z],
];

function withConstruction(config: WatchConfig, patch: Partial<CaseConstruction>): WatchConfig {
  const construction = { ...caseConstruction(config), ...patch };
  return { ...config, case: { ...config.case, construction } };
}

/** Épaisseur minimale imposée par le calibre de la montre (3 mm sans cotes connues). */
export function thicknessFloor(config: WatchConfig): number {
  const movement = MOVEMENTS[config.movement];
  const min = movement ? minThicknessMm(movement) : null;
  return Math.max(CASE_DIMENSIONS[1].min, min ?? 0);
}

/** Recherche de la valeur de réglage dont le nœud tombe au plus près de la cible. */
function nearest(
  range: readonly [number, number],
  distance: (value: number) => number,
  steps = 40,
): number {
  let best = range[0];
  let bestDistance = Infinity;
  for (let i = 0; i <= steps; i++) {
    const value = range[0] + ((range[1] - range[0]) * i) / steps;
    const d = distance(value);
    if (d < bestDistance) {
      bestDistance = d;
      best = value;
    }
  }
  return best;
}

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

export function profileControls(config: WatchConfig): ProfileControl[] {
  const d = watchDimensions(config);
  const controls: ProfileControl[] = [];

  // Sommet du verre : la hauteur du boîtier, jamais sous celle qu'exige le calibre.
  const k = d.z.crystalTop / d.caseThickness;
  controls.push({
    id: 'height',
    label: 'Hauteur',
    node: 'case',
    points: [[0, d.z.crystalTop]],
    // Le sommet du verre est proportionnel à la hauteur : z = k · H.
    apply: (c, _y, z) => {
      const thickness = round(clamp(z / k, thicknessFloor(c), CASE_DIMENSIONS[1].max), 1);
      return { ...c, case: { ...c.case, thicknessMm: thickness } };
    },
  });

  if (config.case.lugs === 'none') return controls;
  let lug: ReturnType<typeof lugLayout>;
  try {
    lug = lugLayout(config, d, false);
  } catch {
    return controls;
  }
  const tip = lug.profile(lug.yTip);

  // Pointe des cornes : la longueur corne à corne (horizontal) et l'épaisseur en pointe.
  controls.push({
    id: 'tip',
    label: 'Pointe des cornes',
    node: 'lugs',
    points: pair(lug.yTip, tip.top),
    apply: (c, y, z) => {
      const lugToLugMm = round(
        clamp(2 * Math.abs(y), CASE_DIMENSIONS[2].min, CASE_DIMENSIONS[2].max),
        1,
      );
      const values = { ...c.case, lugToLugMm };
      const next = caseDimensionsError(c, values) ? c : { ...c, case: { ...c.case, lugToLugMm } };
      const construction = caseConstruction(next);
      const back = watchDimensions(next).z.back;
      const offset = construction.underside === 'flat' ? 0 : construction.tipOffsetMm;
      const tipThicknessMm = round(clamp(z - back - offset, 0.6, next.case.thicknessMm * 0.85));
      return withConstruction(next, { tipThicknessMm });
    },
  });

  // Dessous de la pointe : relevé ou abaissé, le dessous devient courbe.
  controls.push({
    id: 'underside',
    label: 'Dessous des cornes',
    node: 'lugs',
    points: pair(lug.yTip, tip.bottom),
    apply: (c, _y, z) => {
      const construction = caseConstruction(c);
      const back = watchDimensions(c).z.back;
      const tipOffsetMm = round(
        clamp(z - back, -4, Math.max(0, c.case.thicknessMm * 0.85 - construction.tipThicknessMm)),
      );
      const curved = Math.abs(tipOffsetMm) > 0.05;
      return withConstruction(c, {
        tipOffsetMm: curved ? tipOffsetMm : 0,
        underside: curved ? 'curved' : 'flat',
      });
    },
  });

  // Début de la descente, sur le dessus : le réglage « transition ».
  controls.push({
    id: 'descent',
    label: 'Début de la descente',
    node: 'lugs',
    points: pair(lug.profileStart, lug.root.top),
    apply: (c, y) => {
      const target = Math.abs(y);
      const transition = nearest([0, 1], (t) => {
        const l = lugLayout(withConstruction(c, { transition: t }), watchDimensions(c), false);
        return Math.abs(l.profileStart - target);
      });
      return withConstruction(c, { transition: round(transition) });
    },
  });

  // Galbe de la descente : tendu (0) ou bombé (1), lu au milieu de la descente.
  const mid = (lug.profileStart + lug.yTip) / 2;
  controls.push({
    id: 'dome',
    label: 'Galbe de la descente',
    node: 'lugs',
    points: pair(mid, lug.profile(mid).top),
    apply: (c, _y, z) => {
      const dims = watchDimensions(c);
      const dome = nearest([0, 1], (value) => {
        const l = lugLayout(withConstruction(c, { dome: value }), dims, false);
        return Math.abs(l.profile((l.profileStart + l.yTip) / 2).top - z);
      });
      return withConstruction(c, { dome: round(dome) });
    },
  });
  return controls;
}
