/**
 * Impression du cadran en SVG (piste des minutes, textes). Coordonnées en mm, origine au
 * centre, y vers le bas (12 h en haut). Cette même source sert au rendu 2D et à la texture
 * du cadran 3D : ce que l'on voit dans la cellule est ce que l'on voit sur la montre (R6).
 */

export interface DialPrintOptions {
  dialRadius: number;
  /** Physical contour in the 3D convention (+X = 3 h, +Y = 12 h). */
  radiusAt?: (angle: number) => number;
  extent?: number;
  chapterRing: string;
  ink: string;
  /** Couleur de la piste des minutes (par défaut : l'encre). */
  chapterRingInk?: string;
  /** Shared dot size used when the track details do not specify one. */
  chapterRingDotSize?: number;
  chapterRingDetails?: ChapterRingDetails;
  /** Jeu de chiffres (voir numeralHours) et famille typographique. */
  numerals?: string;
  hourMarkers?: import('../core/config/numerals').HourMarkers;
  numeralSystem?: 'arabic' | 'roman';
  numeralFont?: string;
  /** Couleur des chiffres des heures (par défaut : l'encre). */
  numeralInk?: string;
  /** Facteur de taille des chiffres (1 = référence). */
  numeralSize?: number;
  /** Facteur de distance des chiffres au centre (1 = position habituelle). */
  numeralRadius?: number;
  /** Heures (0 = 12 h) dont le chiffre cède la place à une complication. */
  omitHours?: readonly number[];
  /** Règles @font-face à embarquer (polices de style, voir fonts.ts). */
  fontCss?: string;
  brand?: string;
  line2?: string;
  /** Polices de la marque et de la seconde ligne ; absentes, le dessin d'origine. */
  brandFont?: string;
  line2Font?: string;
  /** Taille du rendu en pixels (attributs width/height du SVG). */
  sizePx?: number;
  /** Fond opaque (carte de relief : le noir est le niveau du cadran). */
  background?: string;
  /** Flou des chiffres en mm : leurs bords s'arrondissent en relief. */
  numeralBlur?: number;
}

import { fontAttributes, fontDef } from './fonts';
import { NUMERAL_RADIUS_RANGE } from '../core/config/colors';
import {
  chapterMarkDetails,
  type ChapterMarkGroup,
  type ChapterRingDetails,
} from '../core/config/details';
import {
  CHAPTER_DOT_POSITION,
  CHAPTER_TICK_EDGE,
  chapterTickStart,
} from '../core/config/chapter-ring';
import { numeralHours, type HourMarkers } from '../core/config/numerals';
export { numeralHours } from '../core/config/numerals';

const f = (n: number) => n.toFixed(3);

function polar(r: number, minute: number): [number, number] {
  const a = (minute / 60) * 2 * Math.PI;
  return [r * Math.sin(a), -r * Math.cos(a)];
}

function tick(r0: number, r1: number, minute: number, width: number, color?: string): string {
  const [x0, y0] = polar(r0, minute);
  const [x1, y1] = polar(r1, minute);
  return `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}" stroke-width="${f(width)}"${color ? ` stroke="${color}"` : ''}/>`;
}

function chapterRingMarkup(
  R: number,
  style: string,
  radiusAt?: (angle: number) => number,
  dotSize = 1,
  settings?: DialPrintOptions['chapterRingDetails'],
  ink?: string,
): string {
  if (style === 'none') return '';
  const width = settings?.lineWidth ?? 1;
  const minor = chapterMarkDetails(settings, 'minor');
  const major = chapterMarkDetails(settings, 'major');
  const legacyPosition = settings?.radius ?? 1;
  const position = settings?.position ?? CHAPTER_TICK_EDGE * legacyPosition;
  const accent = settings?.accent && settings.accent !== 'auto' ? settings.accent : ink;
  const accentAt = (minute: number) =>
    settings?.accentAt === 'quarters'
      ? minute % 15 === 0
      : settings?.accentAt === 'zero' && minute === 0;
  const edge = (minute: number) => radiusAt?.(Math.PI / 2 - (minute / 60) * Math.PI * 2) ?? R;
  const outer = (minute: number) => edge(minute) * position;
  const inner = (minute: number, group: ChapterMarkGroup, length = 1, span?: number) => {
    if (span !== undefined) return outer(minute) * (1 - span);
    const depth = (CHAPTER_TICK_EDGE - chapterTickStart(style, group)) * R * length;
    return Math.max(0, outer(minute) - (depth * position) / CHAPTER_TICK_EDGE);
  };
  const mark = (minute: number, weight: number) => {
    const group = minute % 5 === 0 ? 'major' : 'minor';
    const dimensions = group === 'major' ? major : minor;
    return tick(
      inner(minute, group, dimensions.length, dimensions.span),
      outer(minute),
      minute,
      weight * (dimensions.lineWidth ?? 1),
      accentAt(minute) ? accent : undefined,
    );
  };
  const contour = (radius: (minute: number) => number, attrs = '') =>
    radiusAt
      ? `<path d="${Array.from({ length: 240 }, (_, i) => {
          const minute = i / 4;
          const [x, y] = polar(radius(minute), minute);
          return `${i === 0 ? 'M' : 'L'}${f(x)} ${f(y)}`;
        }).join('')}Z"${attrs}/>`
      : `<circle r="${f(radius(0))}"${attrs}/>`;
  const rail = (radius: (minute: number) => number) =>
    contour(radius, ` fill="none" stroke-width="${f(R * 0.006 * width)}"`);
  const parts: string[] = [];
  switch (style) {
    case 'railroad':
      parts.push(
        rail(outer),
        // Le rail intérieur rejoint les graduations les plus courtes dès que leur longueur est éditée.
        rail((minute) =>
          minor.span === undefined && major.span === undefined
            ? inner(minute, 'minor', settings?.length)
            : Math.max(
                inner(minute, 'minor', minor.length, minor.span),
                inner(minute, 'major', major.length, major.span),
              ),
        ),
      );
      for (let m = 0; m < 60; m++) {
        parts.push(mark(m, m % 5 === 0 ? R * 0.014 : R * 0.006));
      }
      break;
    case 'ticks':
      for (let m = 0; m < 60; m++) {
        parts.push(mark(m, m % 5 === 0 ? R * 0.016 : R * 0.007));
      }
      break;
    case 'dots':
      for (let m = 0; m < 60; m++) {
        const large = m % 5 === 0;
        const dots = (large ? major : minor).dotSize ?? dotSize;
        const dotRadius = R * (large ? 0.016 : 0.007) * dots;
        const limit = edge(m);
        const radius =
          settings?.position === undefined
            ? (limit * CHAPTER_TICK_EDGE - R * (CHAPTER_TICK_EDGE - CHAPTER_DOT_POSITION)) *
              legacyPosition
            : Math.min(limit * position, Math.max(0, limit - dotRadius - dots / 2));
        const [x, y] = polar(radius, m);
        parts.push(
          `<circle cx="${f(x)}" cy="${f(y)}" r="${f(dotRadius)}" stroke-width="${f(dots)}"${accentAt(m) && accent ? ` stroke="${accent}" fill="${accent}"` : ''}/>`,
        );
      }
      break;
    case 'five-minute':
      for (let m = 0; m < 60; m += 5) parts.push(mark(m, R * 0.014));
      break;
    default:
      break;
  }
  const marks = parts.join('');
  if (settings?.position === undefined || !marks) return marks;
  // The actual contour trims the ink at the rehaut even for thick strokes.
  return `<defs><clipPath id="minute-track-edge">${contour(edge, ' fill="white" stroke="none"')}</clipPath></defs><g clip-path="url(#minute-track-edge)">${marks}</g>`;
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** Portée maximale des chiffres, en fraction du rayon : la même que celle des index. */
export const NUMERAL_REACH = 0.995;

function numeralsMarkup(
  R: number,
  set: string | undefined,
  fontId: string | undefined,
  radiusAt?: (angle: number) => number,
  omit: readonly number[] = [],
  sizeFactor = 1,
  radiusFactor = 1,
  system: 'arabic' | 'roman' = 'arabic',
  overrides?: HourMarkers,
): string {
  const selected = numeralHours(set, overrides);
  const hours = selected.filter((h) => !omit.includes(h));
  if (hours.length === 0) return '';
  const font = fontDef(fontId);
  const roman = set === 'roman' || system === 'roman';
  const few = selected.length <= 4;
  const reference = few ? 0.74 : 0.77;
  const fraction = reference * radiusFactor;
  // Rapprochés du centre, douze chiffres voisins se toucheraient : la taille est bornée par
  // l'écart entre deux heures (« 10 » ≈ 1,25 cadratin, « VIII » ≈ 2,2).
  // Custom layouts can put even a few numerals on consecutive hours. Keep the historical
  // limit for sparse layouts, and tighten it to the closest actual pair when needed.
  const gap =
    selected.length > 1
      ? Math.min(3, ...selected.map((h, i) => (selected[(i + 1) % selected.length]! - h + 12) % 12))
      : 3;
  const neighbours = 2 * R * fraction * Math.sin((Math.PI * gap) / 12);
  const size = Math.min(
    R * (few ? 0.2 : roman ? 0.12 : 0.14) * sizeFactor,
    neighbours / (roman ? 2.2 : 1.25),
  );
  return hours
    .map((h) => {
      const a = (h / 12) * 2 * Math.PI;
      const edge = radiusAt ? radiusAt(Math.PI / 2 - a) : R;
      // Jusqu'à 100 %, un grand chiffre s'arrête avant la minuterie (≈ 0,9 R).
      const standard = Math.min(edge * reference, edge * 0.9 - size * 0.4);
      // Au-delà, comme les index, il glisse vers le bord : au maximum du curseur, son bord
      // extérieur touche la limite des index, quelles que soient sa taille et sa police.
      const limit = Math.max(standard, edge * NUMERAL_REACH - size * 0.4);
      const reach = (radiusFactor - 1) / (NUMERAL_RADIUS_RANGE.max - 1);
      const radius =
        radiusFactor <= 1
          ? Math.min(edge * fraction, standard)
          : standard + (limit - standard) * Math.min(1, reach);
      const label = roman ? ROMAN[h]! : String(h === 0 ? 12 : h);
      return `<text x="${f(radius * Math.sin(a))}" y="${f(-radius * Math.cos(a))}" font-size="${f(size)}" ${fontAttributes(font)} text-anchor="middle" dominant-baseline="central">${label}</text>`;
    })
    .join('');
}

function escapeXml(text: string): string {
  return text.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function dialPrintSvg(options: DialPrintOptions): string {
  const R = options.dialRadius;
  const size = options.sizePx ?? 2048;
  const extent = options.extent ?? R;
  const text: string[] = [];
  const font = `font-family="Helvetica Neue, Helvetica, Arial, sans-serif" text-anchor="middle"`;
  // A chosen font replaces the original Helvetica; without one, the drawing stays as it was.
  const textFont = (id: string | undefined, original: string) =>
    id ? `${fontAttributes(fontDef(id))} text-anchor="middle"` : `${original}${font}`;
  if (options.brand) {
    text.push(
      `<text y="${f(-R * 0.4)}" font-size="${f(R * 0.085)}" letter-spacing="${f(R * 0.025)}" ${textFont(options.brandFont, 'font-weight="500" ')}>${escapeXml(options.brand)}</text>`,
    );
  }
  if (options.line2) {
    text.push(
      `<text y="${f(R * 0.48)}" font-size="${f(R * 0.05)}" letter-spacing="${f(R * 0.02)}" ${textFont(options.line2Font, '')}>${escapeXml(options.line2)}</text>`,
    );
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${f(-extent)} ${f(-extent)} ${f(2 * extent)} ${f(2 * extent)}">` +
    (options.fontCss ? `<style>${options.fontCss}</style>` : '') +
    (options.background
      ? `<rect x="${f(-extent)}" y="${f(-extent)}" width="${f(2 * extent)}" height="${f(2 * extent)}" fill="${options.background}"/>`
      : '') +
    (options.numeralBlur
      ? `<defs><filter id="numeral-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(options.numeralBlur)}"/></filter></defs>`
      : '') +
    `<g stroke="${options.chapterRingInk ?? options.ink}" fill="${options.chapterRingInk ?? options.ink}" stroke-linecap="butt">${chapterRingMarkup(R, options.chapterRing, options.radiusAt, options.chapterRingDotSize, options.chapterRingDetails, options.chapterRingInk ?? options.ink)}</g>` +
    `<g fill="${options.ink}">${text.join('')}</g>` +
    `<g fill="${options.numeralInk ?? options.ink}"${options.numeralBlur ? ' filter="url(#numeral-blur)"' : ''}>${numeralsMarkup(R, options.numerals, options.numeralFont, options.radiusAt, options.omitHours, options.numeralSize, options.numeralRadius, options.numeralSystem, options.hourMarkers)}</g>` +
    `</svg>`
  );
}

/** Encre lisible sur la couleur de cadran (voir core/config/dial). */
export { printInk as inkForDial } from '../core/config/dial';
