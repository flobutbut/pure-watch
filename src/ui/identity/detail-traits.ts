import { smallSeconds } from '../../core/config/small-seconds';
import { chronograph } from '../../core/config/chronograph';
import { powerReserve } from '../../core/config/power-reserve';
import { complicationHours } from '../../core/config/complications';
import type { WatchConfig } from '../../core/config/types';
import {
  chapterMarkDetails,
  chapterMarkGroups,
  dialSurface,
  indexAt,
} from '../../core/config/details';
import { indexAspect, indexColor } from '../../core/config/colors';
import { indexAspectLabel } from '../colors/index-aspects';
import { chapterMarkSpan, chapterTrackPosition } from '../../core/config/chapter-ring';
import { indexHours, isDoubleIndex } from '../../core/config/numerals';
import { hasIntrinsicColor } from '../../core/config/dial';
import { dialFinish, dialGloss } from '../../core/config/dial-finishes';
import { MESSAGES } from '../../core/i18n/messages';
import { isDialPatternFinish } from '../../render3d/dial-patterns';
import { SCALE_LABELS } from '../colors/scale-labels';
import { MARKER_LABELS } from '../colors/marker-labels';
import { DETAIL_SETTINGS } from '../colors/detail-settings';
import type { Locale } from '../../core/i18n/locale';
import type { Trait } from './identity';
import { subdialAppearance, reserveAppearance } from '../../core/config/subdials';

/** Shared by the identity card and the AI-generation brief. */
export function detailTraits(row: string, config: WatchConfig, locale: Locale): Trait[] {
  const d = config.details;
  if (!d) return [];
  const m = DETAIL_SETTINGS[locale];
  const traits: Trait[] = [];
  const percent = (value: number) => `${Math.round(value * 100)} %`;
  const color = (label: string, value: string | undefined) => {
    if (value !== undefined)
      traits.push({
        label,
        value: value === 'auto' ? m.auto : value,
        ...(value === 'auto' ? {} : { swatch: value }),
      });
  };
  if (row === 'chapter-ring' && config.dial.chapterRing !== 'none' && d.chapterRing) {
    const labels = SCALE_LABELS[locale];
    const style = config.dial.chapterRing;
    const keys = style === 'dots' ? (['dotSize'] as const) : (['length', 'lineWidth'] as const);
    for (const group of chapterMarkGroups(style)) {
      const mark = chapterMarkDetails(d.chapterRing, group);
      for (const key of keys) {
        const value =
          key === 'length' && (mark.span !== undefined || mark.length !== undefined)
            ? chapterMarkSpan(style, group, mark)
            : mark[key];
        if (value !== undefined)
          traits.push({ label: labels.marks[group][key], value: percent(value) });
      }
    }
    if (d.chapterRing.position !== undefined || d.chapterRing.radius !== undefined)
      traits.push({
        label: labels.radius,
        value: percent(chapterTrackPosition(style, d.chapterRing)),
      });
    if (d.chapterRing.accentAt && d.chapterRing.accentAt !== 'none') {
      traits.push({
        label: labels.accents,
        value: d.chapterRing.accentAt === 'zero' ? labels.zero : labels.quarters,
      });
      color(labels.accent, d.chapterRing.accent);
    }
  }
  if (
    ((row === 'small-seconds' && smallSeconds(config)) ||
      (row === 'chronograph' && chronograph(config))) &&
    d.subdials
  ) {
    const mini = subdialAppearance(config);
    color(locale === 'fr' ? 'Couleur des sous-cadrans' : 'Sub-dial colour', mini.color);
    color(m.miniInk, d.subdials?.ink);
    if (mini.customFinish) traits.push(...detailTraits('dial-texture', mini.config, locale));
  }
  if (row === 'power-reserve' && powerReserve(config) && d.reserve) {
    const mini = reserveAppearance(config);
    if (mini.customColor)
      color(locale === 'fr' ? 'Couleur du fond de réserve' : 'Reserve surface colour', mini.color);
    if (mini.customFinish) traits.push(...detailTraits('dial-texture', mini.config, locale));
  }
  if (row === 'dial-texture' && !hasIntrinsicColor(config.dial)) {
    const words = MESSAGES[locale].settings;
    const gloss = dialGloss(config.dial);
    traits.push({
      label: words.sections.gloss,
      value: dialFinish(config.dial) === 'lacquer' ? words.lacquered : words.glosses[gloss],
    });
  }
  if (row === 'dial-texture' && d.dial && !hasIntrinsicColor(config.dial)) {
    const surface = dialSurface(config);
    if (d.dial.fume !== undefined || surface.fume > 0)
      traits.push({ label: m.fume, value: percent(surface.fume) });
    if (surface.fume > 0) color(m.edge, d.dial.edgeColor);
    if (config.dial.texture === 'grained' || isDialPatternFinish(config.dial.texture)) {
      for (const [key, label] of [
        ['grainSize', config.dial.texture === 'grained' ? m.grainSize : m.motifSize],
        ['grainDepth', m.depth],
      ] as const)
        if (d.dial[key] !== undefined) traits.push({ label, value: percent(surface[key]) });
    }
  }
  if (row === 'rehaut-scale' && d.rehaut) {
    color(m.ink, d.rehaut.ink);
    if (d.rehaut.accentAt && d.rehaut.accentAt !== 'none') {
      traits.push({ label: m.accentAt, value: d.rehaut.accentAt === 'zero' ? m.zero : m.quarters });
      color(m.accent, d.rehaut.accent);
    }
    if (d.rehaut.labelSize !== undefined)
      traits.push({ label: m.labelSize, value: percent(d.rehaut.labelSize) });
    if (d.rehaut.tickLength !== undefined)
      traits.push({ label: SCALE_LABELS[locale].length, value: percent(d.rehaut.tickLength) });
    if (d.rehaut.lineWidth !== undefined)
      traits.push({ label: m.lineWidth, value: percent(d.rehaut.lineWidth) });
  }
  if (row === 'numerals' && d.hourMarkers) {
    const names =
      locale === 'fr'
        ? { numeral: 'Chiffre', index: 'Index', none: 'Aucun' }
        : { numeral: 'Numeral', index: 'Index', none: 'None' };
    for (const [hour, kind] of Object.entries(d.hourMarkers).sort(
      ([a], [b]) => (Number(a) % 12) - (Number(b) % 12),
    ))
      traits.push({
        label: `${locale === 'fr' ? 'Repère' : 'Marker'} · ${hour} h`,
        value: names[kind],
      });
  }
  if (row === 'indices' && d.indices) {
    for (const hour of Object.keys(d.indices).sort((a, b) => (Number(a) % 12) - (Number(b) % 12))) {
      const part = indexAt(config, Number(hour) % 12);
      const i = part.dial.indices;
      traits.push({
        label: `${m.individual} · ${hour} h`,
        value: `${m.styles[i.style] ?? i.style} ; ${indexAspectLabel(indexAspect(i), locale)} ; ${m.length} ${percent(i.indexLength)} ; ${m.width} ${percent(i.indexWidth)} ; ${m.radius} ${percent(i.indexRadius)} ; ${i.lume ?? m.noLume}`,
        swatch: indexColor(part),
      });
    }
  }
  if (row === 'indices' && d.doubleIndices) {
    const blocked = complicationHours(config);
    const doubles = indexHours(config).filter(
      (hour) => !blocked.includes(hour) && isDoubleIndex(config, hour),
    );
    if (doubles.length)
      traits.push({
        label: MARKER_LABELS[locale].doubleIndex,
        value: doubles.map((hour) => `${hour || 12} h`).join(', '),
      });
  }
  if (row === 'power-reserve' && powerReserve(config) && d.reserve) {
    if (d.reserve.size !== undefined)
      traits.push({ label: m.size, value: percent(d.reserve.size) });
    if (d.reserve.offsetX !== undefined)
      traits.push({ label: m.x, value: percent(d.reserve.offsetX) });
    if (d.reserve.offsetY !== undefined)
      traits.push({ label: m.y, value: percent(d.reserve.offsetY) });
    color(m.reserveInk, d.reserve.ink);
    color(m.low, d.reserve.lowColor);
    if (d.reserve.label !== undefined)
      traits.push({
        label: m.label,
        value: d.reserve.label || (locale === 'fr' ? 'Aucune inscription' : 'No inscription'),
      });
  }
  return traits;
}
