/**
 * Vue vectorielle du mode avancé : la montre vue de face, en traits, à l'échelle du
 * millimètre. Chaque tracé appartient à un élément de l'arborescence, pour que la sélection
 * puisse laisser les autres en transparence.
 */
import { handAngles, POSTER_TIME } from '../core/clock/angles';
import type { WatchConfig } from '../core/config/types';
import { shapeRadius } from '../core/geometry/case-shape';
import { dialContourFactor, dialRadiusAt } from '../core/geometry/dial-shape';
import { crownAngle, watchDimensions } from '../core/geometry/dimensions';
import { dateComplication } from '../core/config/date';
import { MOVEMENTS } from '../core/movement/movements';
import { caseOutline } from '../render3d/parts/case-envelope';
import type { NodeId } from './tree';

export interface VectorShape {
  node: NodeId;
  d: string;
  /** Trait plus appuyé (contours principaux) ou fin (détails). */
  weight: 'strong' | 'thin';
  fill?: boolean;
  /** Autres éléments que ce tracé représente aussi (la silhouette porte boîtier et cornes). */
  also?: readonly NodeId[];
  /** Trait pointillé : arête cachée ou contour de référence. */
  dashed?: boolean;
}

export interface VectorDrawing {
  shapes: VectorShape[];
  /** Cadre de la vue, en mm (x, y, largeur, hauteur). */
  viewBox: [number, number, number, number];
  /** Rayon de l'enveloppe du mouvement, null s'il n'a pas de cotes (quartz générique). */
  movementRadius: number | null;
  /** Cote du diamètre du boîtier, au-dessus de la montre. */
  diameter: { y: number; half: number; value: number };
}

const STEPS = 180;
const f = (value: number) => Number(value.toFixed(3));

/** Contour fermé, rayon en fonction de l'angle (0 = 3 h, sens trigonométrique vu de face). */
function contour(radius: (angle: number) => number): string {
  const points: string[] = [];
  for (let i = 0; i < STEPS; i++) {
    const a = (i / STEPS) * Math.PI * 2;
    const r = radius(a);
    points.push(`${f(r * Math.cos(a))},${f(-r * Math.sin(a))}`);
  }
  return `M${points.join('L')}Z`;
}

const rect = (x: number, y: number, w: number, h: number) =>
  `M${f(x)},${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;

/** Segment radial entre deux rayons, à un angle mesuré depuis 12 h dans le sens horaire. */
function radial(clockAngle: number, from: number, to: number): string {
  const s = Math.sin(clockAngle);
  const c = -Math.cos(clockAngle);
  return `M${f(from * s)},${f(from * c)}L${f(to * s)},${f(to * c)}`;
}

/** Contour vu de face du boîtier uni à ses cornes (y vers 12 h dans le modèle, vers le bas en SVG). */
function unitedOutline(config: WatchConfig): string | null {
  try {
    const points = caseOutline(config, watchDimensions(config));
    if (points.length < 3) return null;
    return `M${points.map((p) => `${f(p.x)},${f(-p.y)}`).join('L')}Z`;
  } catch {
    return null;
  }
}

export function vectorDrawing(config: WatchConfig): VectorDrawing {
  const d = watchDimensions(config);
  const shapes: VectorShape[] = [];
  const caseAt = (a: number) => d.caseRadius * shapeRadius(config.case.shape, a);

  // Bracelet : deux attaches, de la largeur entre les cornes jusqu'au bord de la vue.
  const strapLength = d.lugToLug * 0.42;
  const lugEnd = d.lugToLug / 2;
  const strapW = config.strap.widthMm;
  shapes.push(
    {
      node: 'strap',
      d: rect(-strapW / 2, -lugEnd - strapLength, strapW, strapLength + 2),
      weight: 'thin',
    },
    { node: 'strap', d: rect(-strapW / 2, lugEnd - 2, strapW, strapLength + 2), weight: 'thin' },
  );

  // Couronne, à sa position.
  const angle = crownAngle(config.crown.position);
  const cr = d.crown;
  const base = caseAt(angle);
  const cx = Math.cos(angle);
  const cy = -Math.sin(angle);
  const px = -cy;
  const py = cx;
  const corner = (along: number, across: number) =>
    `${f(cx * along + px * across)},${f(cy * along + py * across)}`;
  shapes.push({
    node: 'crown',
    d: `M${corner(base - 0.4, -cr.radius)}L${corner(base + cr.length, -cr.radius)}L${corner(base + cr.length, cr.radius)}L${corner(base - 0.4, cr.radius)}Z`,
    weight: 'strong',
  });

  // Boîtier, lunette et ouverture.
  // Silhouette d'un seul tenant, carrure et cornes unies, comme dans le configurateur
  // (même contour que l'enveloppe 3D) ; la carrure seule reste en pointillés.
  const silhouette = unitedOutline(config);
  if (silhouette) {
    shapes.push({ node: 'case', also: ['lugs'], d: silhouette, weight: 'strong', fill: true });
    shapes.push({ node: 'case', d: contour(caseAt), weight: 'thin', dashed: true });
  } else shapes.push({ node: 'case', d: contour(caseAt), weight: 'strong', fill: true });
  const opening = (a: number) => d.openingRadius * dialContourFactor(d, a);
  shapes.push({ node: 'bezel', d: contour(opening), weight: 'thin' });
  if (config.bezel.scale !== 'none' && config.bezel.insert !== 'none') {
    let ticks = '';
    for (let i = 0; i < 60; i++)
      ticks += radial(
        (i / 60) * Math.PI * 2,
        d.openingRadius + 0.3,
        d.openingRadius + (i % 5 ? 0.9 : 1.6),
      );
    shapes.push({ node: 'bezel', d: ticks, weight: 'thin' });
  }

  // Cadran, réhaut et piste des minutes.
  shapes.push({ node: 'rehaut', d: contour(opening), weight: 'thin' });
  shapes.push({ node: 'dial', d: contour((a) => dialRadiusAt(d, a)), weight: 'strong' });
  if (config.dial.chapterRing !== 'none') {
    let track = '';
    const r = d.dialSafeRadius;
    for (let i = 0; i < 60; i++) track += radial((i / 60) * Math.PI * 2, r * 0.93, r * 0.97);
    shapes.push({ node: 'chapter-ring', d: track, weight: 'thin' });
  }

  // Index des heures (la date en remplace un).
  const date = dateComplication(config);
  const dateHour = date ? Number.parseFloat(date.position) : NaN;
  if (config.dial.indices.style !== 'none') {
    let marks = '';
    const r = d.dialSafeRadius * 0.9 * config.dial.indices.indexRadius;
    const length = d.dialSafeRadius * 0.14 * config.dial.indices.indexLength;
    for (let h = 0; h < 12; h++) {
      if (h === dateHour % 12) continue;
      marks += radial((h / 12) * Math.PI * 2, r - length, r);
    }
    shapes.push({ node: 'indices', d: marks, weight: 'strong' });
  }
  if (date) {
    const a = crownAngle(date.position);
    const r = d.dialSafeRadius * 0.72;
    const w = d.dialSafeRadius * 0.2;
    const h = d.dialSafeRadius * 0.14;
    shapes.push({
      node: 'complications',
      d: rect(r * Math.cos(a) - w / 2, -r * Math.sin(a) - h / 2, w, h),
      weight: 'thin',
    });
  }

  // Aiguilles à 10 h 10, et trotteuse.
  const deg = handAngles(POSTER_TIME, 0);
  const angles = {
    hour: (deg.hour * Math.PI) / 180,
    minute: (deg.minute * Math.PI) / 180,
    second: (deg.second * Math.PI) / 180,
  };
  const blade = (a: number, length: number, width: number) => {
    const s = Math.sin(a);
    const c = -Math.cos(a);
    const tip = `${f(length * s)},${f(length * c)}`;
    const side = (k: number) => `${f(-c * width * k)},${f(s * width * k)}`;
    return `M${side(1)}L${tip}L${side(-1)}Z`;
  };
  shapes.push({
    node: 'hour-minute',
    d:
      blade(angles.hour, d.hands.hour, 0.9 * config.hands.hour.width) +
      blade(angles.minute, d.hands.minute, 0.7 * config.hands.minute.width),
    weight: 'thin',
    fill: true,
  });
  if (config.hands.second.style !== 'none')
    shapes.push({
      node: 'seconds',
      d: radial(angles.second, -d.hands.secondTail, d.hands.second),
      weight: 'thin',
    });

  const movement = MOVEMENTS[config.movement];
  const movementRadius = movement?.diameterMm ? movement.diameterMm / 2 : null;

  const halfW = Math.max(d.caseRadius * 1.6, d.lugToLug * 0.75);
  const halfH = lugEnd + strapLength;
  return {
    shapes,
    viewBox: [f(-halfW), f(-halfH), f(2 * halfW), f(2 * halfH)],
    movementRadius,
    diameter: { y: f(-caseAt(Math.PI / 2) - 3), half: d.caseRadius, value: config.case.diameterMm },
  };
}
