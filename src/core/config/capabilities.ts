/**
 * Capacités des pièces (documentation/capacites-pieces.md) : ce que chaque pièce propose de
 * régler, dans quel ordre, et d'où elle peut tenir sa teinte. Le panneau générique
 * (`PartSettings`) lit cette description au lieu de coder chaque pièce.
 *
 * Les pièces y entrent une à une. Celles qui n'y sont pas encore gardent leur panneau propre.
 */
import { chapterRingColor, effectiveDialColor, hasIntrinsicColor, printInk } from './dial';
import { effectiveRehautScale, rehautColor, rehautSettings } from './rehaut';
import { hasBezelInsert } from './bezel';
import { DATE_DISCS, dateComplication } from './date';
import { setAtPath } from './path';
import { INDEX_MATERIALS, handColor, normalizeHex } from './colors';
import { METAL_SHADE_COLORS, METAL_SHADES } from './metals';

import { dialSurface, type ChapterRingDetails, type DialSurface } from './details';
import {
  DIAL_GLOSSES,
  DIAL_MATERIALS,
  DIAL_TEXTURES,
  dialGloss,
  type DialGloss,
  type DialMaterial,
  type DialTexture,
} from './dial-finishes';
import { reserveAppearance, ringAppearance, subdialAppearance } from './subdials';
import type { HexColor, WatchConfig } from './types';

/** Matières des aiguilles : un métal du nuancier, ou une laque de couleur libre. */
export const HAND_MATERIALS = ['metal', 'lacquer'] as const;

/** Pièces décrites par leurs capacités. */
export const CAPABLE_PARTS = [
  'chapterRing',
  'dial',
  'ring',
  'subdials',
  'powerReserve',
  'hands',
  'seconds',
  'indices',
  'rehaut',
  'bezel',
  'date',
] as const;
export type CapablePart = (typeof CAPABLE_PARTS)[number];

export function isCapablePart(part: string): part is CapablePart {
  return (CAPABLE_PARTS as readonly string[]).includes(part);
}

/**
 * Ordre canonique des sections d'un panneau : le lien qui remplace les autres réglages,
 * puis la matière qui décide du reste, la teinte, la surface, et enfin les marquages et le
 * dessin. Tout réglage d'un panneau générique se range dans l'une d'elles.
 */
export const SECTION_ORDER = [
  'link',
  'material',
  'tint',
  'texture',
  'gloss',
  'pigment',
  'marking',
  'design',
] as const;
export type SettingSection = (typeof SECTION_ORDER)[number];

/** Repères mis en valeur par un accent : aucun, le zéro, ou les quatre quarts. */
export const ACCENT_PLACEMENTS = ['none', 'zero', 'quarters'] as const;
export type AccentPlacement = (typeof ACCENT_PLACEMENTS)[number];

/** Teintes qu'une zone peut suivre au lieu d'une teinte libre. Un même nom partout. */
export const TINT_SOURCES = [
  'dialInk',
  'ink',
  'auto',
  'original',
  'toneOnTone',
  'hands',
  'dial',
  'case',
] as const;
export type TintSource = (typeof TINT_SOURCES)[number];

/** Suivre entièrement le cadran, ou régler sa propre surface. */
export const SURFACE_LINKS = ['original', 'custom'] as const;
export type SurfaceLink = (typeof SURFACE_LINKS)[number];

export interface TintSetting {
  kind: 'tint';
  /** Zone colorée de la pièce ; nomme aussi son libellé. */
  id: 'ink' | 'accent' | 'color' | 'edge' | 'lacquer' | 'seconds' | 'insert';
  section: SettingSection;
  /** Sources proposées, dans l'ordre d'affichage ; la teinte libre vient toujours après. */
  sources: readonly TintSource[];
  /** La source suivie, ou la teinte libre. */
  value: TintSource | HexColor;
  /** La teinte réellement rendue, quelle que soit sa source. */
  resolved: HexColor;
  /** Teinte imposée par la matière : la ligne l'affiche sans rien proposer. */
  fixed?: boolean;
  /**
   * Teinte libre mémorisée pendant qu'une source est suivie : revenir à « Couleur libre »
   * la retrouve. Sans elle, la teinte libre part de la teinte rendue.
   */
  memory?: HexColor;
  /** Zones qui ne s'appliquent qu'à certains repères (accent). */
  placement?: { value: AccentPlacement; options: readonly AccentPlacement[] };
  /** Teintes d'autres pièces à copier d'un geste en teinte libre. */
  copies?: readonly { from: 'dial'; color: HexColor }[];
  /** La teinte suivie est un métal : la pastille prend un reflet. */
  metal?: boolean;
}

/** Libellés des options d'un choix (`settings` dans messages.ts). */
export type ChoiceVocabulary =
  'materials' | 'handMaterials' | 'indexMaterials' | 'glosses' | 'links' | 'metals' | 'discs';

export interface ChoiceSetting {
  kind: 'choice';
  id: 'link' | 'material' | 'gloss' | 'metal' | 'disc';
  section: SettingSection;
  value: string;
  options: readonly string[];
  vocabulary: ChoiceVocabulary;
  /** Pastille de chaque option (teintes de métal), à reflet si `metal`. */
  swatches?: Readonly<Record<string, HexColor>>;
  metal?: boolean;
}

export interface RangeSetting {
  kind: 'range';
  id: 'fume' | 'size' | 'depth';
  section: SettingSection;
  value: number;
  min: number;
  max: number;
}

export interface TextureSetting {
  kind: 'texture';
  id: 'texture';
  section: SettingSection;
  value: DialTexture;
  options: readonly DialTexture[];
  /** Ce que les aperçus montrent : la matière, la teinte et la brillance courantes. */
  preview: { material: DialMaterial; color: HexColor; gloss: DialGloss };
  /** Taille et profondeur du motif, pour les textures qui en ont. */
  ranges: readonly RangeSetting[];
}

/** Texte saisi, imprimé sur la pièce (marque, seconde ligne du cadran). */
export interface TextSetting {
  kind: 'text';
  id: 'brand' | 'line2';
  section: SettingSection;
  value: string;
  maxLength: number;
  /** Police du texte (`FONTS`) ; `sans` tant qu'aucune n'est choisie. */
  font: string;
}

/** Longueur d'une ligne de texte du cadran : elle tient entre le centre et la piste. */
export const DIAL_TEXT_LENGTH = 32;

export type Setting = TintSetting | ChoiceSetting | RangeSetting | TextureSetting | TextSetting;
export type SettingId = Setting['id'];

export interface PartCapabilities {
  part: CapablePart;
  /** Réglages, déjà rangés dans l'ordre canonique des sections. */
  settings: readonly Setting[];
}

const sectionRank = (setting: Setting) => SECTION_ORDER.indexOf(setting.section);
const hex = (value: string) => normalizeHex(value) ?? ('#000000' as HexColor);
const isSource = (value: string): value is TintSource =>
  (TINT_SOURCES as readonly string[]).includes(value);

/** Les textures à motif ont une taille et une profondeur ; l'uni et le soleillé n'en ont pas. */
export function hasPatternScale(texture: string): boolean {
  return texture !== 'plain' && texture !== 'sunburst';
}

/** Bord du fumé en automatique : la teinte du fond, très assombrie. */
function darkened(color: string): HexColor {
  const n = Number.parseInt(color.slice(1, 7), 16);
  const channel = (shift: number) =>
    Math.round(((n >> shift) & 255) * 0.18)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`.toUpperCase() as HexColor;
}

// ---------------------------------------------------------------------------------------------
// Surfaces du cadran : le cadran lui-même, puis l'anneau, les sous-cadrans et la réserve.

/** Section des détails qui porte la surface propre d'une zone. */
type SurfacePart = 'ring' | 'subdials' | 'powerReserve';
const SURFACE_SECTION = { ring: 'ring', subdials: 'subdials', powerReserve: 'reserve' } as const;

function surfaceAppearance(part: SurfacePart, config: WatchConfig) {
  return part === 'ring'
    ? ringAppearance(config)
    : part === 'powerReserve'
      ? reserveAppearance(config)
      : subdialAppearance(config);
}

/** Matière, teinte, fumé, texture et brillance d'une surface telle qu'elle est rendue. */
function surfaceSettings(
  dial: WatchConfig['dial'],
  surface: ReturnType<typeof dialSurface>,
  textures: readonly DialTexture[],
  color: Omit<TintSetting, 'kind' | 'id' | 'section' | 'resolved' | 'fixed'>,
): Setting[] {
  const resolved = hex(effectiveDialColor(dial));
  const material = (DIAL_MATERIALS as readonly string[]).includes(dial.material)
    ? dial.material
    : 'metal';
  const settings: Setting[] = [
    {
      kind: 'choice',
      id: 'material',
      section: 'material',
      value: material,
      options: DIAL_MATERIALS,
      vocabulary: 'materials',
    },
  ];
  if (hasIntrinsicColor(dial)) {
    settings.push({ kind: 'tint', id: 'color', section: 'tint', ...color, resolved, fixed: true });
    return settings;
  }
  const texture = (textures as readonly string[]).includes(dial.texture)
    ? (dial.texture as DialTexture)
    : 'plain';
  const gloss = dialGloss(dial);
  settings.push(
    { kind: 'tint', id: 'color', section: 'tint', ...color, resolved },
    { kind: 'range', id: 'fume', section: 'tint', value: surface.fume, min: 0, max: 1 },
  );
  if (surface.fume > 0)
    settings.push({
      kind: 'tint',
      id: 'edge',
      section: 'tint',
      sources: ['auto'],
      value: surface.edgeColor === 'auto' ? 'auto' : hex(surface.edgeColor),
      resolved: surface.edgeColor === 'auto' ? darkened(resolved) : hex(surface.edgeColor),
    });
  settings.push(
    {
      kind: 'texture',
      id: 'texture',
      section: 'texture',
      value: texture,
      options: textures,
      preview: { material: 'metal', color: resolved, gloss },
      ranges: hasPatternScale(texture)
        ? [
            {
              kind: 'range',
              id: 'size',
              section: 'texture',
              value: surface.grainSize,
              min: 0.4,
              max: 2.5,
            },
            {
              kind: 'range',
              id: 'depth',
              section: 'texture',
              value: surface.grainDepth,
              min: 0,
              max: 2,
            },
          ]
        : [],
    },
    {
      kind: 'choice',
      id: 'gloss',
      section: 'gloss',
      value: gloss,
      options: DIAL_GLOSSES,
      vocabulary: 'glosses',
    },
  );
  return settings;
}

/** Le cadran principal n'a pas l'azuré, réservé aux zones secondaires. */
const MAIN_TEXTURES = DIAL_TEXTURES.filter((texture) => texture !== 'azure');

/** Une zone qui suit le cadran n'a rien de propre : ni matière, ni texture, ni brillance. */
function surfaceLink(part: SurfacePart, config: WatchConfig): SurfaceLink {
  const own = config.details?.[SURFACE_SECTION[part]];
  return own?.material || own?.texture || own?.gloss ? 'custom' : 'original';
}

export function partCapabilities(part: CapablePart, config: WatchConfig): PartCapabilities {
  let settings: Setting[];
  switch (part) {
    case 'chapterRing': {
      const track = config.details?.chapterRing ?? {};
      const ink = hex(chapterRingColor(config.dial));
      const accent = track.accent && track.accent !== 'auto' ? track.accent : null;
      settings = [
        {
          kind: 'tint',
          id: 'ink',
          section: 'marking',
          sources: ['dialInk'],
          value: config.dial.chapterRingColor === 'match' ? 'dialInk' : ink,
          resolved: ink,
        },
        {
          kind: 'tint',
          id: 'accent',
          section: 'marking',
          sources: ['ink'],
          value: accent ?? 'ink',
          resolved: accent ?? ink,
          placement: { value: track.accentAt ?? 'none', options: ACCENT_PLACEMENTS },
        },
      ];
      break;
    }
    case 'dial':
      settings = [
        ...surfaceSettings(config.dial, dialSurface(config), MAIN_TEXTURES, {
          sources: [],
          value: hex(config.dial.color),
        }),
        ...(['brand', 'line2'] as const).map((id): TextSetting => ({
          kind: 'text',
          id,
          section: 'marking',
          value: config.dial.text[id],
          maxLength: DIAL_TEXT_LENGTH,
          font: config.dial.text[`${id}Font`] ?? 'sans',
        })),
      ];
      break;
    case 'ring':
    case 'subdials':
    case 'powerReserve': {
      const own = config.details?.[SURFACE_SECTION[part]];
      const mini = surfaceAppearance(part, config);
      const link = surfaceLink(part, config);
      const color = {
        sources: [part === 'ring' ? 'toneOnTone' : 'original'] as const,
        value:
          own?.color && own.color !== 'match'
            ? hex(own.color)
            : part === 'ring'
              ? ('toneOnTone' as const)
              : ('original' as const),
      };
      const all = surfaceSettings(mini.config.dial, dialSurface(mini.config), DIAL_TEXTURES, color);
      settings = [
        {
          kind: 'choice',
          id: 'link',
          section: 'link',
          value: link,
          options: SURFACE_LINKS,
          vocabulary: 'links',
        },
        // Suivre le cadran remplace matière, texture et brillance ; la teinte reste propre.
        ...all.filter(
          (setting) =>
            link === 'custom' ||
            setting.section === 'tint' ||
            (setting.kind === 'tint' && setting.fixed),
        ),
      ];
      break;
    }
    case 'hands': {
      const hands = config.hands;
      settings = [
        {
          kind: 'choice',
          id: 'material',
          section: 'material',
          value: hands.material,
          options: HAND_MATERIALS,
          vocabulary: 'handMaterials',
        },
        hands.material === 'lacquer'
          ? {
              kind: 'tint',
              id: 'lacquer',
              section: 'tint',
              sources: [],
              value: hex(hands.color),
              resolved: hex(hands.color),
            }
          : {
              kind: 'choice',
              id: 'metal',
              section: 'tint',
              value: hands.metal,
              options: METAL_SHADES,
              vocabulary: 'metals',
              swatches: METAL_SHADE_COLORS,
              metal: true,
            },
      ];
      break;
    }
    case 'indices': {
      const indices = config.dial.indices;
      settings = [
        {
          kind: 'choice',
          id: 'material',
          section: 'material',
          value: indices.material,
          options: INDEX_MATERIALS,
          vocabulary: 'indexMaterials',
        },
      ];
      if (indices.material === 'metal')
        settings.push({
          kind: 'choice',
          id: 'metal',
          section: 'tint',
          value: indices.metal,
          options: METAL_SHADES,
          vocabulary: 'metals',
          swatches: METAL_SHADE_COLORS,
          metal: true,
        });
      // A luminous print takes its tone from the pigment, set further down the panel.
      else if (indices.material === 'lacquer' || !indices.lume)
        settings.push({
          kind: 'tint',
          id: indices.material === 'lacquer' ? 'lacquer' : 'ink',
          section: 'tint',
          sources: [],
          value: hex(indices.color),
          resolved: hex(indices.color),
        });
      break;
    }
    case 'rehaut': {
      const rehaut = rehautSettings(config);
      const track = config.details?.rehaut ?? {};
      settings = [
        {
          kind: 'tint',
          id: 'color',
          section: 'tint',
          sources: ['dial', 'case'],
          value:
            rehaut.finish === 'dial'
              ? 'dial'
              : rehaut.finish === 'metal'
                ? 'case'
                : hex(rehaut.color),
          resolved: hex(rehautColor(config)),
          memory: hex(rehaut.color),
          metal: rehaut.finish === 'metal',
        },
      ];
      // Its ink and accent only exist on a profile wide enough to carry graduations.
      if (effectiveRehautScale(config) !== 'none') {
        const own = track.ink && track.ink !== 'auto' ? hex(track.ink) : null;
        const ink = own ?? hex(printInk(rehautColor(config)));
        const accent = track.accent && track.accent !== 'auto' ? hex(track.accent) : null;
        settings.push(
          {
            kind: 'tint',
            id: 'ink',
            section: 'marking',
            sources: ['auto'],
            value: own ?? 'auto',
            resolved: ink,
          },
          {
            kind: 'tint',
            id: 'accent',
            section: 'marking',
            sources: ['ink'],
            value: accent ?? 'ink',
            resolved: accent ?? ink,
            placement: { value: track.accentAt ?? 'none', options: ACCENT_PLACEMENTS },
          },
        );
      }
      break;
    }
    case 'bezel': {
      settings = hasBezelInsert(config)
        ? [
            {
              kind: 'tint',
              id: 'insert',
              section: 'tint',
              sources: [],
              value: hex(config.bezel.color),
              resolved: hex(config.bezel.color),
            },
          ]
        : [];
      break;
    }
    case 'date': {
      const date = dateComplication(config);
      settings = date
        ? [
            {
              kind: 'choice',
              id: 'disc',
              section: 'tint',
              value: date.disc,
              options: ['white', 'black', 'dial'],
              vocabulary: 'discs',
              swatches: {
                white: hex(DATE_DISCS.white.color),
                black: hex(DATE_DISCS.black.color),
                dial: hex(effectiveDialColor(config.dial)),
              },
            },
          ]
        : [];
      break;
    }
    case 'seconds': {
      const follows = config.hands.second.color === 'match';
      settings = [
        {
          kind: 'tint',
          id: 'seconds',
          section: 'tint',
          sources: ['hands'],
          value: follows ? 'hands' : hex(config.hands.second.color),
          resolved: hex(follows ? handColor(config) : config.hands.second.color),
          copies: [{ from: 'dial', color: hex(effectiveDialColor(config.dial)) }],
          metal: follows && config.hands.material === 'metal',
        },
      ];
      break;
    }
  }
  return { part, settings: settings.sort((a, b) => sectionRank(a) - sectionRank(b)) };
}

// ---------------------------------------------------------------------------------------------
// Écriture.

function withChapterTrack(config: WatchConfig, track: ChapterRingDetails): WatchConfig {
  return { ...config, details: { ...config.details, chapterRing: track } };
}

/** Surface réglée d'une zone, en repartant de ce qu'elle montre (héritage compris). */
function patchSurface(
  part: CapablePart,
  config: WatchConfig,
  patch: Partial<DialSurface>,
): WatchConfig {
  if (part === 'dial') {
    const surface: Record<string, unknown> = { ...config.details?.dial, ...patch };
    for (const [key, value] of Object.entries(patch)) if (value === undefined) delete surface[key];
    return { ...config, details: { ...config.details, dial: surface as DialSurface } };
  }
  if (
    part === 'chapterRing' ||
    part === 'hands' ||
    part === 'seconds' ||
    part === 'indices' ||
    part === 'rehaut' ||
    part === 'bezel' ||
    part === 'date'
  )
    return config;
  const section = SURFACE_SECTION[part];
  const own = config.details?.[section];
  const shown = own?.surface ?? surfaceAppearance(part, config).config.details?.dial ?? {};
  const surface: Record<string, unknown> = { ...shown, ...patch };
  for (const [key, value] of Object.entries(patch)) if (value === undefined) delete surface[key];
  return withSection(config, section, { ...own, surface: surface as DialSurface });
}

function withSection(
  config: WatchConfig,
  section: (typeof SURFACE_SECTION)[SurfacePart],
  value: object,
): WatchConfig {
  return { ...config, details: { ...config.details, [section]: value } } as WatchConfig;
}

/** Fait suivre une source à une zone, ou lui donne une teinte libre. */
export function setTint(
  part: CapablePart,
  config: WatchConfig,
  slot: TintSetting['id'],
  value: TintSource | HexColor,
): WatchConfig {
  const source = isSource(value);
  if (slot === 'edge')
    return patchSurface(part, config, { edgeColor: source ? 'auto' : hex(value) });
  switch (part) {
    case 'chapterRing': {
      if (slot === 'ink')
        return {
          ...config,
          dial: { ...config.dial, chapterRingColor: source ? 'match' : hex(value) },
        };
      const track = { ...(config.details?.chapterRing ?? {}) };
      // Suivre l'encre retire la teinte : le lien n'en garde aucune trace.
      if (source) delete track.accent;
      else track.accent = hex(value);
      return withChapterTrack(config, track);
    }
    case 'dial':
      return source ? config : { ...config, dial: { ...config.dial, color: hex(value) } };
    case 'hands':
      return source ? config : { ...config, hands: { ...config.hands, color: hex(value) } };
    case 'indices':
      return source
        ? config
        : {
            ...config,
            dial: { ...config.dial, indices: { ...config.dial.indices, color: hex(value) } },
          };
    case 'rehaut': {
      if (slot === 'color')
        return {
          ...config,
          rehaut: {
            ...config.rehaut,
            ...(value === 'dial'
              ? { finish: 'dial' }
              : value === 'case'
                ? { finish: 'metal' }
                : { finish: 'custom', color: hex(value) }),
          },
        };
      const track: Record<string, unknown> = { ...config.details?.rehaut };
      if (source) delete track[slot];
      else track[slot] = hex(value);
      return { ...config, details: { ...config.details, rehaut: track } } as WatchConfig;
    }
    case 'bezel':
      return source ? config : { ...config, bezel: { ...config.bezel, color: hex(value) } };
    case 'date':
      return config;
    case 'seconds':
      return {
        ...config,
        hands: {
          ...config.hands,
          second: { ...config.hands.second, color: source ? 'match' : hex(value) },
        },
      };
    case 'ring':
    case 'subdials':
    case 'powerReserve': {
      const section = SURFACE_SECTION[part];
      const own = { ...config.details?.[section] } as Record<string, unknown>;
      if (source) delete own['color'];
      else own['color'] = hex(value);
      return withSection(config, section, own);
    }
  }
}

/** Choisit les repères qui portent une zone (accent). */
export function setPlacement(
  part: CapablePart,
  config: WatchConfig,
  slot: TintSetting['id'],
  placement: AccentPlacement,
): WatchConfig {
  if (slot !== 'accent') return config;
  if (part === 'rehaut')
    return {
      ...config,
      details: { ...config.details, rehaut: { ...config.details?.rehaut, accentAt: placement } },
    };
  if (part !== 'chapterRing') return config;
  return withChapterTrack(config, { ...config.details?.chapterRing, accentAt: placement });
}

/** Lien, matière, texture ou brillance. */
export function setChoice(
  part: CapablePart,
  config: WatchConfig,
  id: ChoiceSetting['id'] | TextureSetting['id'],
  value: string,
): WatchConfig {
  if (part === 'chapterRing' || part === 'seconds' || part === 'rehaut' || part === 'bezel')
    return config;
  if (part === 'date') return setAtPath(config, `complications.date.${id}`, value);
  if (part === 'dial') return { ...config, dial: { ...config.dial, [id]: value } };
  if (part === 'hands') return { ...config, hands: { ...config.hands, [id]: value } };
  if (part === 'indices')
    return {
      ...config,
      dial: { ...config.dial, indices: { ...config.dial.indices, [id]: value } },
    };
  const section = SURFACE_SECTION[part];
  const own = { ...config.details?.[section] } as Record<string, unknown>;
  if (id === 'link') {
    if (value === 'original') {
      delete own['material'];
      delete own['texture'];
      delete own['gloss'];
    } else {
      // Personnaliser part de ce que la zone montre : rien ne change à l'œil.
      const shown = surfaceAppearance(part, config).config.dial;
      own['material'] = shown.material;
      own['texture'] = shown.texture;
      own['gloss'] = shown.gloss;
    }
    return withSection(config, section, own);
  }
  own[id] = value;
  // Une nouvelle texture garde la brillance déjà réglée de la zone.
  if (id === 'texture' && !own['gloss'])
    own['gloss'] = surfaceAppearance(part, config).config.dial.gloss;
  return withSection(config, section, own);
}

/** Fumé, taille ou profondeur du motif. */
export function setRange(
  part: CapablePart,
  config: WatchConfig,
  id: RangeSetting['id'],
  value: number,
): WatchConfig {
  const key = id === 'fume' ? 'fume' : id === 'size' ? 'grainSize' : 'grainDepth';
  return patchSurface(part, config, { [key]: value });
}

/** Texte imprimé : la marque ou la seconde ligne du cadran. */
export function setText(
  part: CapablePart,
  config: WatchConfig,
  id: TextSetting['id'],
  value: string,
): WatchConfig {
  if (part !== 'dial') return config;
  const text = value.slice(0, DIAL_TEXT_LENGTH);
  return { ...config, dial: { ...config.dial, text: { ...config.dial.text, [id]: text } } };
}

/** Police d'un texte de la pièce (marque, seconde ligne du cadran). */
export function setFont(
  part: CapablePart,
  config: WatchConfig,
  id: TextSetting['id'],
  font: string,
): WatchConfig {
  if (part !== 'dial') return config;
  return {
    ...config,
    dial: { ...config.dial, text: { ...config.dial.text, [`${id}Font`]: font } },
  };
}
