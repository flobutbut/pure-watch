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
import { formatNumber } from '../core/i18n/locale';
import { caseOutline } from '../render3d/parts/case-envelope';
import { caseDeckTop } from '../render3d/parts/levels';
import { lugLayout, strapSeat } from '../render3d/parts/lugs';
import type { NodeId } from './tree';

export interface VectorShape {
  node: NodeId;
  d: string;
  /** Trait plus appuyé (contours principaux) ou fin (détails). */
  weight: 'strong' | 'thin';
  /** Remplissage : clair (pièces) ou sombre (aiguilles). */
  fill?: 'light' | 'dark';
  /** Autres éléments que ce tracé représente aussi (la silhouette porte boîtier et cornes). */
  also?: readonly NodeId[];
  /** Trait pointillé : arête cachée ou contour de référence. */
  dashed?: boolean;
}

/** Vue de face (cadran) ou de côté (profil, vu depuis 3 h). */
export type VectorSide = 'front' | 'side';

/** Une cote : son trait (avec ses attaches) et son texte. */
export interface Dimension {
  node: NodeId;
  d: string;
  x: number;
  y: number;
  label: string;
}

export interface VectorDrawing {
  shapes: VectorShape[];
  /** Cadre de la vue, en mm (x, y, largeur, hauteur). */
  viewBox: [number, number, number, number];
  /** Enveloppe du mouvement (contour et axe), null s'il n'a pas de cotes (quartz générique). */
  envelope: { outline: string; axis: string } | null;
  dimension: Dimension;
}

const STEPS = 180;
/** Longueur de bracelet montrée au-delà des cornes (mm). */
const STRAP_SHOWN = 12;
/** Jeu entre le dessous du cadran et le haut du calibre (pieds de cadran), comme en 3D. */
const DIAL_FEET_MM = 0.4;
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

  // Début du bracelet : de la barrette jusqu'un peu au-delà des cornes, le bout laissé
  // ouvert (pointillés) ; la partie sous les cornes est cachée par la silhouette.
  const lugEnd = d.lugToLug / 2;
  const strapW = config.strap.widthMm;
  const seat = safe(() => strapSeat(config, d));
  const lug = config.case.lugs === 'none' ? null : safe(() => lugLayout(config, d, false));
  const caseEdge = caseAt(Math.PI / 2);
  const strapNear = seat ? Math.max(caseEdge - 1.2, seat.y - 1) : caseEdge - 0.8;
  const strapFar = Math.max(lugEnd, caseEdge) + STRAP_SHOWN;
  for (const sign of [-1, 1]) {
    const near = sign * strapNear;
    const far = sign * strapFar;
    shapes.push(
      {
        node: 'strap',
        d: `M${f(-strapW / 2)},${f(far)}L${f(-strapW / 2)},${f(near)}L${f(strapW / 2)},${f(near)}L${f(strapW / 2)},${f(far)}`,
        weight: 'thin',
        fill: 'light',
      },
      {
        node: 'strap',
        d: `M${f(-strapW / 2)},${f(far)}v${f(sign * 3)}M${f(strapW / 2)},${f(far)}v${f(sign * 3)}`,
        weight: 'thin',
        dashed: true,
      },
    );
  }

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
    shapes.push({ node: 'case', also: ['lugs'], d: silhouette, weight: 'strong', fill: 'light' });
    shapes.push({ node: 'case', d: contour(caseAt), weight: 'thin', dashed: true });
  } else shapes.push({ node: 'case', d: contour(caseAt), weight: 'strong', fill: 'light' });

  // Barrettes : visibles entre les cornes, en pointillés dans les cornes qui les logent.
  if (seat && lug) {
    const inner = d.lugWidth / 2;
    const outer = inner + lug.thickness * 0.8;
    for (const sign of [-1, 1]) {
      const y = f(sign * seat.y);
      shapes.push(
        { node: 'strap', d: `M${f(-inner)},${y}H${f(inner)}`, weight: 'strong' },
        {
          node: 'strap',
          d: `M${f(-outer)},${y}H${f(-inner)}M${f(inner)},${y}H${f(outer)}`,
          weight: 'thin',
          dashed: true,
        },
      );
    }
  }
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
    fill: 'dark',
  });
  if (config.hands.second.style !== 'none')
    shapes.push({
      node: 'seconds',
      d: radial(angles.second, -d.hands.secondTail, d.hands.second),
      weight: 'thin',
    });

  const movement = MOVEMENTS[config.movement];
  const r = movement?.diameterMm ? movement.diameterMm / 2 : null;
  const envelope = r
    ? {
        outline: `M${f(r)},0A${f(r)},${f(r)} 0 1 0 ${f(-r)},0A${f(r)},${f(r)} 0 1 0 ${f(r)},0Z`,
        axis: 'M-1.2,0H1.2M0,-1.2V1.2',
      }
    : null;

  const halfW = Math.max(d.caseRadius * 1.6, d.lugToLug * 0.75);
  const halfH = strapFar + 4;
  const y = f(-caseEdge - 3);
  const half = d.caseRadius;
  return {
    shapes,
    viewBox: [f(-halfW), f(-halfH), f(2 * halfW), f(2 * halfH)],
    envelope,
    dimension: {
      node: 'case',
      d: `M${f(-half)},${y}H${f(half)}M${f(-half)},${f(y - 1)}v2M${f(half)},${f(y - 1)}v2`,
      x: 0,
      y: f(y - 0.8),
      label: `Ø ${formatNumber(config.case.diameterMm, 'fr', 1)}`,
    },
  };
}

/**
 * Vue de côté, depuis 3 h : 12 h à gauche, le cadran vers le haut. Profil des cornes et du
 * boîtier, lunette, verre, couronne, début du bracelet sur ses barrettes, et le calibre
 * logé sous le cadran.
 */
export function sideDrawing(config: WatchConfig): VectorDrawing {
  const d = watchDimensions(config);
  const shapes: VectorShape[] = [];
  const caseAt = (a: number) => d.caseRadius * shapeRadius(config.case.shape, a);
  const X = (y: number) => f(-y);
  const Z = (z: number) => f(-z);
  const pt = (y: number, z: number) => `${X(y)},${Z(z)}`;
  const edge = caseAt(Math.PI / 2);
  const deck = caseDeckTop(d);
  const lug = config.case.lugs === 'none' ? null : safe(() => lugLayout(config, d, false));
  const seat = safe(() => strapSeat(config, d));
  const reach = lug ? lug.yTip : edge;

  // Bracelet : bande inclinée qui part de la barrette, bout ouvert.
  const band = 2.5;
  for (const sign of [-1, 1]) {
    const y0 = seat ? seat.y : edge - 0.8;
    const z0 = seat ? seat.z : d.z.back + d.caseThickness * 0.28;
    const tilt = (seat?.tilt ?? 0) + 0.12;
    const uy = sign * Math.cos(tilt);
    const uz = -Math.sin(tilt);
    // Normale vers le haut de la bande.
    const ny = -uz * sign;
    const nz = Math.abs(uy);
    const at = (s: number, n: number) => pt(sign * y0 + uy * s + ny * n, z0 + uz * s + nz * n);
    const L = STRAP_SHOWN + (reach - y0) + 2;
    shapes.push(
      {
        node: 'strap',
        d: `M${at(L, band / 2)}L${at(-0.6, band / 2)}L${at(-0.6, -band / 2)}L${at(L, -band / 2)}`,
        weight: 'thin',
        fill: 'light',
      },
      {
        node: 'strap',
        d: `M${at(L, band / 2)}L${at(L + 3, band / 2)}M${at(L, -band / 2)}L${at(L + 3, -band / 2)}`,
        weight: 'thin',
        dashed: true,
      },
    );
  }

  // Carrure et cornes : le profil des cornes de bout en bout, la carrure dessous.
  if (lug) {
    const points = Array.from({ length: 121 }, (_, i) => -lug.yTip + (i / 120) * lug.yTip * 2);
    const upper = points.map((y) => pt(y, lug.profile(Math.abs(y)).top));
    const lower = [...points].reverse().map((y) => pt(y, lug.profile(Math.abs(y)).bottom));
    shapes.push({
      node: 'case',
      also: ['lugs'],
      d: `M${upper.join('L')}L${lower.join('L')}Z`,
      weight: 'strong',
      fill: 'light',
    });
    shapes.push({
      node: 'case',
      d: `M${pt(-edge, deck)}V${Z(d.z.back)}M${pt(edge, deck)}V${Z(d.z.back)}`,
      weight: 'thin',
      dashed: true,
    });
  } else
    shapes.push({
      node: 'case',
      d: `M${pt(-edge, deck)}L${pt(edge, deck)}L${pt(edge, d.z.back)}L${pt(-edge, d.z.back)}Z`,
      weight: 'strong',
      fill: 'light',
    });

  // Lunette, puis verre bombé jusqu'à son sommet.
  const bezel = d.bezelRadius * shapeRadius(config.case.shape, Math.PI / 2);
  shapes.push({
    node: 'bezel',
    d: `M${pt(-bezel, deck)}L${pt(-bezel, d.z.bezelTop)}L${pt(bezel, d.z.bezelTop)}L${pt(bezel, deck)}Z`,
    weight: 'strong',
    fill: 'light',
  });
  const glass = d.openingRadius;
  shapes.push({
    node: 'crystal',
    d: `M${pt(-glass, d.z.bezelTop)}Q${pt(0, 2 * d.z.crystalTop - d.z.bezelTop)} ${pt(glass, d.z.bezelTop)}`,
    weight: 'thin',
  });

  // Cadran (caché par la carrure) et couronne, face à nous depuis 3 h.
  shapes.push({
    node: 'dial',
    d: `M${pt(-d.dialRadius, 0)}H${X(d.dialRadius)}`,
    weight: 'thin',
    dashed: true,
  });
  const angle = crownAngle(config.crown.position);
  const cy = caseAt(angle) * Math.sin(angle);
  const cz = (d.z.back + deck) / 2;
  const cr = Math.min(d.crown.radius, (deck - d.z.back) / 2);
  shapes.push({
    node: 'crown',
    d: `M${pt(cy + cr, cz)}A${f(cr)},${f(cr)} 0 1 0 ${pt(cy - cr, cz)}A${f(cr)},${f(cr)} 0 1 0 ${pt(cy + cr, cz)}Z`,
    weight: 'strong',
    fill: 'light',
  });

  // Barrettes, vues en bout dans les cornes.
  if (seat && lug) {
    const r = lug.barRadius;
    for (const sign of [-1, 1]) {
      const c = pt(sign * seat.y + r, seat.z);
      shapes.push({
        node: 'strap',
        d: `M${c}A${f(r)},${f(r)} 0 1 0 ${pt(sign * seat.y - r, seat.z)}A${f(r)},${f(r)} 0 1 0 ${c}Z`,
        weight: 'strong',
      });
    }
  }

  // Calibre : un bloc sous le cadran, posé sur ses pieds.
  const movement = MOVEMENTS[config.movement];
  const envelope =
    movement?.diameterMm && movement.heightMm
      ? (() => {
          const r = movement.diameterMm / 2;
          const top = -DIAL_FEET_MM;
          const bottom = top - movement.heightMm;
          return {
            outline: `M${pt(-r, top)}L${pt(r, top)}L${pt(r, bottom)}L${pt(-r, bottom)}Z`,
            axis: `M${pt(0, top + 0.8)}V${Z(bottom - 0.8)}`,
          };
        })()
      : null;

  // Cote de hauteur, à droite (côté 6 h).
  const x = f(reach + 2.5);
  const top = d.z.crystalTop;
  const halfW = reach + STRAP_SHOWN + 6;
  const zTop = top + 5;
  const zBottom = d.z.back - 10;
  return {
    shapes,
    viewBox: [f(-halfW), Z(zTop), f(2 * halfW), f(zTop - zBottom)],
    envelope,
    dimension: {
      node: 'case',
      d: `M${x},${Z(top)}V${Z(d.z.back)}M${f(x - 1)},${Z(top)}h2M${f(x - 1)},${Z(d.z.back)}h2`,
      x: f(x + 1.2),
      y: f(-(top + d.z.back) / 2 + 0.6),
      label: `H ${formatNumber(config.case.thicknessMm, 'fr', 1)}`,
    },
  };
}

function safe<T>(make: () => T): T | null {
  try {
    return make();
  } catch {
    return null;
  }
}
