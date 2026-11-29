/** Contenu de la fiche d'identité : la configuration lue comme une fiche technique. */
import rawCatalog from '../../data/catalog.json';
import { CATALOG_EN } from '../../core/i18n/catalog-en';
import type { RowDef } from '../../core/catalog/types';
import { ralName, tint } from '../../core/color/names';
import { bezelScale, hasBezelInsert, bezelLayout, bezelShape } from '../../core/config/bezel';
import { handAdjustment, handStyle } from '../../core/config/hands';
import { PART_SETTINGS } from '../colors/part-settings';
import { detailTraits } from './detail-traits';
import { CASE_DRAWINGS, caseConstruction, isCasePreset } from '../../core/config/case-construction';
import { STRAP_LABELS } from '../colors/strap-settings';
import { strapSettings } from '../../core/config/strap';
import { handColor, indexAspect, indexColor } from '../../core/config/colors';
import { indexAspectLabel } from '../colors/index-aspects';
import { hasLume, lumeChoice, lumePigment } from '../../core/config/lume';
import { dateComplication } from '../../core/config/date';
import { chronograph } from '../../core/config/chronograph';
import { powerReserve } from '../../core/config/power-reserve';
import { smallSeconds } from '../../core/config/small-seconds';
import { subdialHand } from '../../core/config/subdial-hand';
import { subdialAppearance, reserveAppearance, ringAppearance } from '../../core/config/subdials';
import { dialRing } from '../../core/config/dial-ring';
import { subdialStyle } from '../../core/config/subdial-style';
import { SUBDIAL_HAND_LABELS } from '../colors/subdial-hand-labels';
import { indexHours, numeralHours, numeralSystem } from '../../core/config/numerals';
import { numeralMaterial } from '../../core/config/material';
import {
  chapterRingColor,
  effectiveDialColor,
  hasIntrinsicColor,
  numeralColor,
} from '../../core/config/dial';
import { dialFinish } from '../../core/config/dial-finishes';
import { getAtPath, matchesValue } from '../../core/config/path';
import {
  effectiveRehautProfile,
  effectiveRehautScale,
  rehautColor,
} from '../../core/config/rehaut';
import type { WatchConfig } from '../../core/config/types';
import { watchDimensions } from '../../core/geometry/dimensions';
import type { Locale } from '../../core/i18n/locale';
import { MESSAGES, type Messages } from '../../core/i18n/messages';
import { mm, visibleDialMm } from '../../core/movement/compatibility';

export interface Trait {
  label: string;
  value: string;
  /** Couleur à montrer en pastille ; `metal` donne le reflet des finitions métalliques. */
  swatch?: string;
  metal?: boolean;
  /** Référence de fabrication, sous la valeur (RAL le plus proche, ou procédé à valider). */
  reference?: string;
}

export interface TraitSection {
  title: string;
  traits: Trait[];
}

const GROUP_TITLES = ['case', 'face', 'hands', 'complications', 'strap'] as const;
const groupTitle = (group: string, m: Messages['identity']) =>
  GROUP_TITLES.find((id) => id === group) ? m[group as (typeof GROUP_TITLES)[number]] : m.others;

/** Values the renderer substitutes: the card shows what the watch actually wears. */
const EFFECTIVE: Record<string, (config: WatchConfig) => unknown> = {
  'bezel-scale': bezelScale,
  'fixed-bezel-scale': bezelScale,
  rehaut: effectiveRehautProfile,
  'rehaut-scale': effectiveRehautScale,
  // A rotating bezel needs a round opening, whatever the chosen dial outline.
  'dial-shape': (config) => watchDimensions(config).dialShape,
  // Champs absents : le guichet porte ses valeurs par défaut.
  'date-window': (config) => dateComplication(config)?.window,
  'date-disc': (config) => dateComplication(config)?.disc,
  'small-seconds-style': (config) => smallSeconds(config)?.style,
  'power-reserve-style': (config) => powerReserve(config)?.style,
  'chronograph-counters': (config) => chronograph(config)?.counters,
  'chronograph-pushers': (config) => chronograph(config)?.pushers,
};

function rowValue(row: RowDef, config: WatchConfig): string {
  const actual = EFFECTIVE[row.id]?.(config) ?? getAtPath(config, row.path);
  const variant = row.variants.find((v) => matchesValue(actual, v.value));
  if (variant) return variant.i18n.name;
  return typeof actual === 'string' || typeof actual === 'number' ? String(actual) : '—';
}

/** Finitions dont la couleur vient d'une peinture ou d'une laque : RAL a un sens. */
const PAINTED_DIALS = new Set(['matte', 'lacquer']);

/** Colours are not grid rows: they follow the row whose panel edits them. */
function colorTraits(row: RowDef, config: WatchConfig, locale: Locale): Trait[] {
  const all = MESSAGES[locale];
  const m = all.identity;
  const tintName = (color: string) => tint(color, locale).name;
  /** A painted or lacquered surface: its name, and the nearest RAL as a maker's reference. */
  const painted = (label: string, color: string): Trait => {
    const { name, ral } = tint(color, locale);
    const ralLabel = ral ? ralName(ral, locale) : '';
    return {
      label,
      value: name,
      swatch: color,
      reference: ral ? `≈ RAL ${ral.code}${ralLabel === name ? '' : ` ${ralLabel}`}` : m.noRal,
    };
  };
  const share = (value: number, of: 'size' | 'length' | 'width' | 'distance') =>
    Math.abs(value - 1) < 0.005 ? m.standard : m.share(Math.round(value * 100), of);

  if (row.id === 'dial-texture' && !hasIntrinsicColor(config.dial)) {
    const color = effectiveDialColor(config.dial);
    if (PAINTED_DIALS.has(dialFinish(config.dial))) return [painted(m.dialColor, color)];
    // Sunburst, guilloché, fumé… : the tone comes from a galvanic or PVD process, not a paint.
    return [{ label: m.dialColor, value: tintName(color), swatch: color, reference: m.sample }];
  }
  if (row.id === 'chapter-ring' && config.dial.chapterRing !== 'none') {
    const color = config.dial.chapterRingColor;
    return [
      color === 'match'
        ? { label: m.chapterRingColor, value: m.dialInk, swatch: chapterRingColor(config.dial) }
        : painted(m.chapterRingColor, color),
    ];
  }
  if (row.id === 'hands') {
    if (config.hands.material === 'lacquer')
      return [
        {
          ...painted(m.handsMaterial, config.hands.color),
          value: m.lacquered(tintName(config.hands.color)),
        },
      ];
    return [
      {
        label: m.handsMaterial,
        value: all.settings.metals[config.hands.metal],
        swatch: handColor(config),
        metal: true,
      },
    ];
  }
  if (row.id === 'seconds' && config.hands.second.style !== 'none') {
    if (config.hands.second.color !== 'match')
      return [painted(m.secondsColor, config.hands.second.color)];
    return [
      {
        label: m.secondsColor,
        value: m.matchHands,
        swatch: handColor(config),
        metal: config.hands.material !== 'lacquer',
      },
    ];
  }
  if (row.id === 'rehaut') {
    if (config.rehaut.finish === 'custom') return [painted(m.rehautTint, config.rehaut.color)];
    return [
      {
        label: m.rehautTint,
        value: all.rehautFinish[config.rehaut.finish] ?? config.rehaut.finish,
        swatch: rehautColor(config),
        metal: config.rehaut.finish === 'metal',
      },
    ];
  }
  // Writing system and layout share the panel attached to the numeral positions.
  if (
    row.id === 'numerals' &&
    numeralHours(config.dial.indices.numerals, config.details?.hourMarkers).length > 0
  ) {
    const { numeralSize, numeralRadius, numeralColor: color } = config.dial.indices;
    return [
      {
        label: m.numeralScript,
        value: numeralSystem(config.dial.indices) === 'roman' ? m.roman : m.arabic,
      },
      { label: m.numeralSize, value: share(numeralSize, 'size') },
      { label: m.numeralPosition, value: share(numeralRadius, 'distance') },
      ...numeralMaterialTraits(config, all, () =>
        color === 'match'
          ? { label: m.numeralColor, value: m.dialInk, swatch: numeralColor(config.dial) }
          : painted(m.numeralColor, color),
      ),
    ];
  }
  if (row.id === 'indices' && config.dial.indices.style !== 'none') {
    const { indexLength, indexWidth, indexRadius } = config.dial.indices;
    return [
      {
        label: all.lume.indexFinish,
        value: indexAspectLabel(indexAspect(config.dial.indices), locale),
        swatch: indexColor(config),
        metal: config.dial.indices.material === 'metal',
      },
      { label: m.indexLength, value: share(indexLength, 'length') },
      { label: m.indexWidth, value: share(indexWidth, 'width') },
      { label: m.indexPosition, value: share(indexRadius, 'distance') },
    ];
  }
  if (row.id === 'bezel' && hasBezelInsert(config))
    return [painted(m.bezelColor, config.bezel.color)];
  const ring = row.id === 'dial-ring' ? dialRing(config) : null;
  if (ring) {
    const c = all.colors;
    const appearance = ringAppearance(config);
    const texture = config.details?.ring?.texture;
    const finishName =
      texture === 'azure'
        ? c.azureFinish
        : texture
          ? (DIAL_TEXTURE_NAMES[locale](texture) ?? texture)
          : null;
    return [
      { label: c.ringRelief, value: ring.relief === 'raised' ? c.ringRaised : c.ringFlat },
      { label: c.ringInner, value: c.ringOfRadius(Math.round(ring.inner * 100)) },
      { label: c.ringOuter, value: c.ringOfRadius(Math.round(ring.outer * 100)) },
      ...(finishName ? [{ label: c.ringFinish, value: finishName }] : []),
      ...(hasIntrinsicColor(appearance.config.dial)
        ? []
        : [painted(c.ringColor, appearance.color)]),
    ];
  }
  return [];
}

/** Nom d'une texture de cadran, dans la langue de la fiche. */
const DIAL_TEXTURE_NAMES: Record<Locale, (texture: string) => string | undefined> = {
  fr: (texture) =>
    rawCatalog.rows.find((r) => r.id === 'dial-texture')?.variants.find((v) => v.value === texture)
      ?.i18n.name,
  en: (texture) => {
    const variant = rawCatalog.rows
      .find((r) => r.id === 'dial-texture')
      ?.variants.find((v) => v.value === texture);
    return variant ? CATALOG_EN['dial-texture']?.variants?.[variant.id] : undefined;
  },
};

/** Cotes d'abord, puis chaque pièce dans l'ordre de la grille. */
export function identitySections(
  rows: readonly RowDef[],
  config: WatchConfig,
  locale: Locale = 'fr',
): TraitSection[] {
  rows = rows.flatMap((row) => {
    if (row.id !== 'numerals' && row.id !== 'rehaut') return [row];
    const additions = (row.id === 'rehaut' ? ['rehaut-scale'] : ['numeral-font', 'indices']).filter(
      (id) =>
        !rows.some((r) => r.id === id) &&
        (id === 'rehaut-scale'
          ? effectiveRehautProfile(config) !== 'classic'
          : id === 'numeral-font'
            ? numeralHours(config.dial.indices.numerals, config.details?.hourMarkers).length > 0
            : indexHours(config).length > 0),
    );
    return [
      row,
      ...additions.map((id) => {
        const definition = rawCatalog.rows.find((r) => r.id === id)! as RowDef;
        return locale === 'fr'
          ? definition
          : {
              ...definition,
              i18n: { ...definition.i18n, name: CATALOG_EN[id]!.name },
              variants: definition.variants.map((v) => ({
                ...v,
                i18n: { ...v.i18n, name: CATALOG_EN[id]!.variants?.[v.id] ?? v.i18n.name },
              })),
            };
      }),
    ];
  });
  const m = MESSAGES[locale];
  const len = (value: number, digits = 2) => mm(value, digits, locale);
  const sections: TraitSection[] = [
    {
      title: m.identity.dimensions,
      traits: [
        { label: m.dimensions.diameterMm, value: len(config.case.diameterMm) },
        { label: m.dimensions.thicknessMm, value: len(config.case.thicknessMm) },
        { label: m.dimensions.lugToLugMm, value: len(config.case.lugToLugMm) },
        { label: m.dimensions.lugWidthMm, value: len(config.case.lugWidthMm) },
        {
          label: m.identity.visibleDial,
          value: len(Math.round(visibleDialMm(config) * 10) / 10, 1),
        },
      ],
    },
  ];
  for (const row of rows) {
    // La taille est déjà détaillée dans les cotes.
    if (row.id === 'case-size') continue;
    const title = groupTitle(row.group, m.identity);
    let section = sections.find((s) => s.title === title);
    if (!section) sections.push((section = { title, traits: [] }));
    section.traits.push({ label: row.i18n.name, value: rowValue(row, config) });
    section.traits.push(...colorTraits(row, config, locale));
    // Guichet et disque se règlent dans le panneau de la date : la fiche les montre sous elle.
    if (row.id === 'date' && dateComplication(config))
      for (const id of ['date-window', 'date-disc', 'date-loupe']) {
        const definition = rawCatalog.rows.find((r) => r.id === id)! as RowDef;
        const selected = definition.variants.find((v) =>
          matchesValue(EFFECTIVE[id]?.(config) ?? getAtPath(config, definition.path), v.value),
        );
        section.traits.push({
          label: locale === 'en' ? CATALOG_EN[id]!.name : definition.i18n.name,
          value: selected
            ? locale === 'en'
              ? (CATALOG_EN[id]?.variants?.[selected.id] ?? selected.i18n.name)
              : selected.i18n.name
            : '—',
        });
      }
    const styleId =
      row.id === 'small-seconds' && smallSeconds(config)
        ? 'small-seconds-style'
        : row.id === 'chronograph' && chronograph(config)
          ? 'chronograph-counters'
          : row.id === 'power-reserve' && powerReserve(config)
            ? 'power-reserve-style'
            : null;
    if (styleId) {
      const definition = rawCatalog.rows.find((r) => r.id === styleId)!;
      const selected = definition.variants.find((v) => v.value === EFFECTIVE[styleId]!(config));
      section.traits.push({
        label:
          styleId === 'small-seconds-style'
            ? m.colors.subdialRelief
            : locale === 'en'
              ? CATALOG_EN[styleId]!.name
              : definition.i18n.name,
        value: selected
          ? locale === 'en'
            ? (CATALOG_EN[styleId]?.variants?.[selected.id] ?? selected.i18n.name)
            : selected.i18n.name
          : '—',
      });
    }
    if (styleId && styleId !== 'small-seconds-style') {
      const definition = rawCatalog.rows.find((r) => r.id === 'small-seconds-style')!;
      const style = subdialStyle(config, row.id === 'power-reserve' ? 'reserve' : 'subdials');
      const selected = definition.variants.find((v) => v.value === style)!;
      section.traits.push({
        label: m.colors.subdialRelief,
        value:
          locale === 'fr'
            ? selected.i18n.name
            : CATALOG_EN['small-seconds-style']!.variants![selected.id]!,
      });
    }
    if (styleId) {
      const hand = subdialHand(config, row.id === 'power-reserve');
      const labels = SUBDIAL_HAND_LABELS[locale];
      section.traits.push({
        label:
          row.id === 'power-reserve'
            ? locale === 'fr'
              ? 'Aiguille de réserve'
              : 'Power reserve hand'
            : labels.title,
        value: labels.styles[hand.style] ?? hand.style,
      });
      if (hand.style !== 'none')
        section.traits.push({
          label:
            row.id === 'power-reserve'
              ? locale === 'fr'
                ? 'Couleur de l’aiguille de réserve'
                : 'Reserve hand colour'
              : labels.color,
          value: hand.color === 'match' ? m.colors.matchHands : hand.color,
          swatch: hand.color === 'match' ? handColor(config) : hand.color,
          metal: hand.color === 'match' && config.hands.material !== 'lacquer',
        });
    }
    const mini = row.id === 'power-reserve' ? reserveAppearance(config) : subdialAppearance(config);
    if (styleId && mini.customFinish) {
      const texture = mini.config.dial.texture;
      section.traits.push({
        label: row.id === 'power-reserve' ? m.colors.reserveFinish : m.colors.subdialFinish,
        value:
          texture === 'azure'
            ? m.colors.azureFinish
            : (rows.find((r) => r.id === 'dial-texture')?.variants.find((v) => v.value === texture)
                ?.i18n.name ?? texture),
      });
    }
    if (row.id === 'strap') {
      const strap = strapSettings(config);
      const labels = STRAP_LABELS[locale];
      section.traits.push(
        {
          label: strap.type === 'leather' ? labels.style : labels.shape,
          value: labels.styles[strap.material]!,
        },
        { label: labels.length, value: labels.sizes[strap.length ?? 'standard'] },
        { label: labels.taper, value: len(strap.taperMm ?? 4) },
        {
          label: labels.color,
          value: strap.color,
          swatch: strap.color,
          metal: strap.type === 'metal',
        },
        {
          label: labels.buckle,
          value: strap.buckle === 'deployant' ? labels.deployant : labels.tang,
        },
        { label: labels.finish, value: labels.finishes[strap.buckleFinish ?? 'case'] },
      );
      if (strap.type === 'leather')
        section.traits.push({
          label: labels.stitching,
          value: strap.stitching ?? labels.none,
          ...(strap.stitching ? { swatch: strap.stitching } : {}),
        });
    }
    section.traits.push(...detailTraits(row.id, config, locale));
    const construction = caseConstruction(config);
    if (row.id === 'case-shape')
      section.traits.push(
        {
          label: locale === 'fr' ? 'Galbe du dessus' : 'Top curvature',
          value: `${Math.round(construction.dome * 100)} %`,
        },
        {
          label: locale === 'fr' ? 'Arêtes' : 'Edges',
          value:
            construction.edge === 'sharp'
              ? locale === 'fr'
                ? 'Vives'
                : 'Sharp'
              : `${construction.edge === 'chamfer' ? (locale === 'fr' ? 'Chanfrein' : 'Chamfer') : locale === 'fr' ? 'Arrondi' : 'Rounded'} ${construction.edgeSizeMm} mm`,
        },
      );
    if (row.id === 'case-shape') {
      const names =
        locale === 'fr'
          ? ['Classiques', 'Effilées', 'Gouttes', 'Intégrées', 'Sans cornes']
          : ['Classic', 'Tapered', 'Teardrop', 'Integrated', 'No lugs'];
      section.traits.push({
        label: locale === 'fr' ? 'Attaches' : 'Attachments',
        value: isCasePreset(config)
          ? (names[CASE_DRAWINGS.indexOf(config.case.lugs as (typeof CASE_DRAWINGS)[number])] ??
            names[0]!)
          : locale === 'fr'
            ? 'Personnalisées'
            : 'Custom',
      });
      if (construction.attachment !== 'none')
        section.traits.push(
          {
            label: locale === 'fr' ? 'Fondu du raccord' : 'Root blend',
            value: `${Math.round(construction.integration * 100)} %`,
          },
          {
            label: locale === 'fr' ? 'Dessous des cornes' : 'Lug underside',
            value:
              construction.underside === 'flat'
                ? locale === 'fr'
                  ? 'Aligné sur le boîtier'
                  : 'Aligned with case'
                : `${construction.tipOffsetMm} mm`,
          },
          {
            label: locale === 'fr' ? 'Largeur des cornes' : 'Lug width',
            value: `${construction.lugWidthMm.toFixed(2)} mm`,
          },
          {
            label: locale === 'fr' ? 'Perçages' : 'Drilling',
            value: construction.drilled
              ? locale === 'fr'
                ? 'Oui'
                : 'Yes'
              : locale === 'fr'
                ? 'Non'
                : 'No',
          },
        );
      section.traits.push({
        label: locale === 'fr' ? 'Protections de couronne' : 'Crown guards',
        value:
          config.crown.guard || config.crown.style === 'guarded'
            ? locale === 'fr'
              ? 'Oui'
              : 'Yes'
            : locale === 'fr'
              ? 'Non'
              : 'No',
      });
    }
    const settings = PART_SETTINGS[locale];
    if (
      row.id === 'hands' &&
      ['hour', 'minute'].some((part) => {
        const a = handAdjustment(config.hands, part as 'hour' | 'minute');
        return a.style !== 'match' || a.length !== 1 || a.width !== 1;
      })
    ) {
      for (const part of ['hour', 'minute'] as const) {
        const a = handAdjustment(config.hands, part);
        section.traits.push(
          {
            label: part === 'hour' ? settings.hourDesign : settings.minuteDesign,
            value: settings.styles[handStyle(config.hands, part)] ?? handStyle(config.hands, part),
          },
          {
            label: part === 'hour' ? settings.hourLength : settings.minuteLength,
            value: `${Math.round(a.length * 100)} %`,
          },
          {
            label: part === 'hour' ? settings.hourWidth : settings.minuteWidth,
            value: `${Math.round(a.width * 100)} %`,
          },
        );
      }
    }
    if (row.id === 'bezel') {
      const b = bezelLayout(config);
      if (
        b.shape !== 'case' ||
        b.width !== 1 ||
        b.height !== 1 ||
        b.finish !== 'case' ||
        b.treatment !== 'case'
      ) {
        const d = watchDimensions(config);
        section.traits.push(
          {
            label: settings.bezelShape,
            value: settings.shapes[bezelShape(config)] ?? bezelShape(config),
          },
          { label: settings.bezelWidth, value: len(Number(d.bezelWidth.toFixed(2))) },
          {
            label: settings.bezelHeight,
            value: `${Math.round(b.height * 100)} %`,
          },
          { label: settings.bezelFinish, value: settings.finishes[b.finish] ?? b.finish },
          {
            label: settings.bezelTreatment,
            value: settings.treatments[b.treatment] ?? b.treatment,
          },
        );
      }
    }
    if (row.id === 'hands' || (row.id === 'indices' && config.dial.indices.style !== 'none')) {
      const part = row.id === 'hands' ? config.hands : config.dial.indices;
      const lm = m.lume;
      section.traits.push({
        label: row.id === 'hands' ? lm.hands : lm.indices,
        value: hasLume(part) ? lm.enabled : lm.disabled,
      });
      if (hasLume(part)) {
        const selected = lumeChoice(part);
        const pigment = lumePigment(selected.kind)!;
        section.traits.push(
          { label: lm.pigment, value: pigment.name },
          { label: lm.day, value: tint(selected.day, locale).name, swatch: selected.day },
          {
            label: lm.emission,
            value: tint(selected.night, locale).name,
            swatch: selected.night,
          },
        );
      }
    }
  }
  return sections;
}

/** Matière des chiffres : rien de plus pour l'encre mate, sinon matière, effet et teinte. */
function numeralMaterialTraits<T>(
  config: WatchConfig,
  all: Messages,
  inkColor: () => T,
): (T | { label: string; value: string; swatch: string; metal?: boolean })[] {
  const material = numeralMaterial(config);
  const label = all.material.numerals;
  if (material.kind === 'lume') {
    const pigment = lumePigment(material.pigment);
    return [
      {
        label,
        value: `${all.material.kinds.lume} · ${pigment?.name ?? material.pigment}`,
        swatch: material.day,
      },
    ];
  }
  if (material.kind === 'metal')
    return [
      {
        label,
        value: `${all.settings.metals[material.metal]} · ${all.material.effects[material.effect]}`,
        swatch: material.color,
        metal: true,
      },
    ];
  if (material.effect === 'matte') return [inkColor()];
  return [inkColor(), { label, value: all.material.effects.varnished!, swatch: material.color }];
}
