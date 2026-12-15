/** Versioned, self-contained watch links. No catalog indices or server storage. */
import { z } from 'zod';
import type { Catalog } from '../catalog/types';
import { defaultConfig } from './defaults';
import { getAtPath, isPlainObject, setAtPath } from './path';
import { blackTonneauPilot, cushionPilot } from './pilot';
import type { WatchConfig } from './types';
import frozenDefaults from './url-v1-defaults.json';
import { withoutSeconds } from './seconds';
import { normalizeNumerals } from './numerals';
import { DEFAULT_LUME, normalizeLume, lumePigment } from './lume';
import { HAND_STYLES } from './hands';
import { BEZEL_SHAPES, BEZEL_FINISHES, BEZEL_TREATMENTS } from './bezel';
import { LUG_JOINS } from './lugs';
import { caseConstruction, casePreset, type CaseConstruction } from './case-construction';
import { detailsSchema, cleanDetails } from './details';
import { DIAL_TEXTURE_IDS } from './dial-finishes';
import { METAL_SHADES } from './metals';
import { V1_PREFIX, V2_PREFIX, decodeLinkPayload, encodeLinkPayload } from './link-codec';
import { isOutlineShape, withRegisteredOutline } from '../geometry/custom-shape';

// Wire defaults and identifiers are immutable for v1; link format 2 reuses them as they are.
// Changing application defaults or reordering the catalog must never reinterpret an already
// shared link.
// Older v1 links predate dial.shape. Their implicit shape remains round; the frozen
// JSON and all existing wire identifiers stay unchanged.
// The retired single dial finish became material, texture and gloss (November 2026).
const FROZEN_DIAL = Object.fromEntries(
  Object.entries(frozenDefaults.dial).filter(([key]) => key !== 'finish'),
) as Omit<typeof frozenDefaults.dial, 'finish'>;
// The single index finish too.
const FROZEN_INDICES = Object.fromEntries(
  Object.entries(frozenDefaults.dial.indices).filter(([key]) => key !== 'finish'),
) as Omit<typeof frozenDefaults.dial.indices, 'finish'>;
// Likewise the single hand finish became a material and a metal shade (November 2026).
const FROZEN_HANDS = Object.fromEntries(
  Object.entries(frozenDefaults.hands).filter(([key]) => key !== 'finish'),
) as Omit<typeof frozenDefaults.hands, 'finish'>;
const V1_DEFAULTS = {
  ...frozenDefaults,
  case: {
    ...frozenDefaults.case,
    // Black PVD and patina became a treatment, separate from the finish (November 2026).
    treatment: 'none',
    profile: 'curved',
    lugJoin: 'detached',
    construction: casePreset(40),
  },
  bezel: {
    ...frozenDefaults.bezel,
    angleDeg: 0,
    shape: 'case',
    width: 1,
    height: 1,
    finish: 'case',
    treatment: 'case',
  },
  dial: {
    ...FROZEN_DIAL,
    texture: 'plain',
    gloss: 'matte',
    shape: 'round',
    size: 'open',
    chapterRingColor: 'match',
    indices: {
      ...FROZEN_INDICES,
      material: 'metal',
      metal: 'steel',
      color: '#E8EBF0',
      ...DEFAULT_LUME,
      numeralSystem: 'arabic',
      numeralSize: 1,
      numeralRadius: 1,
      numeralColor: 'match',
      indexLength: 1,
      indexWidth: 1,
      indexRadius: 1,
    },
  },
  hands: {
    ...FROZEN_HANDS,
    material: 'metal',
    metal: 'steel',
    color: '#E8EBF0',
    ...DEFAULT_LUME,
    hour: { style: 'match', length: 1, width: 1 },
    minute: { style: 'match', length: 1, width: 1 },
  },
  rehaut: { profile: 'classic', finish: 'dial', color: '#111317', scale: 'none' },
} as WatchConfig;
const MAX_HASH_LENGTH = 16_384;
const id = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const text = z.string().max(120);
const mm = z.number().finite().positive().max(200);
const boolean = z.boolean();

interface Field {
  path: string;
  schema: z.ZodType;
  ids?: Readonly<Record<string, number>>;
  bit?: boolean;
}
const field = (path: string, schema: z.ZodType = id, ids?: Field['ids']): Field => ({
  path,
  schema,
  ids,
});
const bit = (path: string): Field => ({ path, schema: boolean, bit: true });

// These numbers are assigned identifiers, NOT positions in the live catalog.
// Append new identifiers; never reuse or renumber an existing one.
const POSITIONS = { '12h': 1, '3h': 2, '4h30': 3, '6h': 4, '9h': 5, '2h': 6, '4h': 7 };
/** Polices du cadran : chiffres, marque et seconde ligne partagent les mêmes jetons. */
const FONT_IDS = {
  sans: 1,
  'sans-bold': 2,
  geometric: 3,
  serif: 4,
  mono: 5,
  'art-nouveau': 6,
  'art-deco': 7,
  lapidary: 8,
  condensed: 9,
  futurist: 10,
  italic: 11,
  black: 12,
  slab: 13,
  'fat-face': 14,
  stencil: 15,
};
const FIELDS_V1: Readonly<Record<string, Field>> = {
  a: field('case.shape', id, {
    round: 1,
    cushion: 2,
    tonneau: 3,
    octagon: 4,
    square: 5,
    rectangle: 6,
    asymmetric: 7,
  }),
  b: field('case.diameterMm', z.number().finite().min(22).max(48)),
  c: field('case.thicknessMm', z.number().finite().min(3).max(25)),
  d: field('case.lugToLugMm', mm),
  e: field('case.lugWidthMm', mm),
  f: field('case.lugs', id, {
    straight: 1,
    curved: 2,
    pointed: 3,
    faceted: 4,
    teardrop: 5,
    drilled: 6,
    integrated: 7,
    none: 8,
  }),
  g: field('case.material', id, {
    steel: 1,
    titanium: 2,
    bronze: 3,
    'gold-yellow': 4,
    'gold-rose': 5,
    ceramic: 6,
    brass: 7,
    carbon: 8,
  }),
  h: field('case.finish', id, {
    mixed: 1,
    brushed: 2,
    polished: 3,
    sandblasted: 4,
  }),
  i: field('case.caseback', id, { solid: 1, display: 2, engraved: 3 }),
  j: field('crown.style', id, { fluted: 1, onion: 2, pointed: 3, square: 4, pump: 5, guarded: 6 }),
  k: field('crown.position', id, POSITIONS),
  l: bit('crown.guard'),
  m: bit('crown.screwed'),
  n: field('bezel.type', id, {
    smooth: 1,
    thin: 2,
    thick: 3,
    coin: 4,
    fluted: 5,
    notched: 6,
    rotating: 7,
    rounded: 8,
    stepped: 9,
    'fixed-scale': 10,
  }),
  o: field('bezel.insert', id, {
    none: 1,
    aluminium: 2,
    ceramic: 3,
    sapphire: 4,
    'engraved-steel': 5,
  }),
  p: field('bezel.scale', id, {
    none: 1,
    'dive-60': 2,
    '12h': 3,
    '24h': 4,
    tachymeter: 5,
    pulsometer: 6,
    telemeter: 7,
  }),
  q: field('bezel.color', hex),
  r: field('bezel.pip', id, { none: 1, lume: 2, triangle: 3, hollow: 4 }),
  s: field('crystal.type', id, {
    'sapphire-flat': 1,
    'sapphire-domed': 2,
    'sapphire-box': 3,
    mineral: 4,
    acrylic: 5,
  }),
  t: field('crystal.coating', id, {
    none: 1,
    'ar-inner': 2,
    'ar-double': 3,
    'ar-blue': 4,
    'ar-violet': 5,
  }),
  u: bit('crystal.cyclops'),
  v: field('dial.material', id, { metal: 1, 'mother-of-pearl': 3, oil: 8 }),
  w: field('dial.texture', id, DIAL_TEXTURE_IDS),
  x: field('dial.color', hex),
  y: field('dial.pattern', text.nullable()),
  z: field('dial.chapterRing', id, { none: 1, railroad: 2, dots: 3, ticks: 4, 'five-minute': 5 }),
  A: field('dial.indices.style', id, {
    baton: 1,
    'baton-facet': 2,
    dauphine: 3,
    dots: 4,
    triangles: 5,
    baguettes: 6,
    drops: 7,
    none: 8,
    dive: 9,
    'mixed-batons': 10,
  }),
  B: field('dial.indices.material', id, { metal: 1, lacquer: 2, print: 3 }),
  C: field('dial.indices.lume', text.nullable()),
  D: field('dial.indices.numerals', id, {
    none: 1,
    all: 2,
    cardinal: 3,
    twelve: 4,
    'six-twelve': 5,
    explorer: 6,
    roman: 7,
    even: 8,
    empty: 9,
  }),
  E: field('dial.indices.numeralFont', id, FONT_IDS),
  F: field('dial.text.brand', text),
  G: field('dial.text.line2', text),
  H: field('dial.text.position', id, POSITIONS),
  bq: field('dial.text.brandFont', id, FONT_IDS),
  br: field('dial.text.line2Font', id, FONT_IDS),
  I: field('hands.set', id, {
    baton: 1,
    dauphine: 2,
    sword: 3,
    leaf: 4,
    breguet: 5,
    syringe: 6,
    spear: 7,
    pencil: 8,
    spade: 9,
    'art-deco': 10,
    skeleton: 11,
    cathedral: 12,
    oblong: 13,
  }),
  J: field('hands.material', id, { metal: 1, lacquer: 2 }),
  K: field('hands.lume', text.nullable()),
  L: field('hands.second.style', id, {
    thin: 1,
    counterweight: 2,
    lollipop: 3,
    arrow: 4,
    triangle: 5,
    baton: 6,
    diamond: 7,
    teardrop: 8,
    'ring-tail': 9,
    lightning: 10,
    none: 11,
    oblong: 12,
  }),
  M: field('hands.second.color', z.union([hex, z.literal('match')])),
  N: bit('hands.second.counterweight'),
  O: field(
    'complications',
    z.array(z.object({ type: id, position: id }).catchall(z.unknown())).max(8),
  ),
  P: field('strap.type'),
  Q: field('strap.material'),
  R: field('strap.color', hex),
  S: field('strap.stitching', hex.nullable()),
  T: field('strap.widthMm', mm),
  U: field('strap.buckle'),
  V: field('view.time', z.enum(['live', 'fixed']), { live: 1, fixed: 2 }),
  W: field('view.lighting', id, { studio: 1, day: 2, 'warm-interior': 3, night: 4 }),
  X: bit('view.night'),
  Y: field('style', id.nullable()),
  Z: field('movement'),
  aa: field('dial.shape', id, {
    round: 1,
    cushion: 2,
    tonneau: 3,
    octagon: 4,
    square: 5,
    rectangle: 6,
  }),
  ab: field('hands.color', hex),
  ac: field('rehaut.profile', id, { classic: 1, sloped: 2, concave: 3, stepped: 4, flat: 5 }),
  ad: field('rehaut.finish', id, { dial: 1, metal: 2, custom: 3 }),
  ae: field('rehaut.color', hex),
  af: field('rehaut.scale', id, { none: 1, minutes: 2, 'five-minute': 3, '24h': 4, tachymeter: 5 }),
  ag: field('dial.size', id, { compact: 1, balanced: 2, open: 3 }),
  ah: field('case.profile', id, { straight: 1, curved: 2, faceted: 3, stepped: 4 }),
  ai: field('bezel.angleDeg', z.number().finite().min(0).lt(360)),
  aj: field('dial.indices.numeralSize', z.number().finite().min(0.5).max(2)),
  ak: field('dial.indices.numeralRadius', z.number().finite().min(0.4).max(1.2)),
  al: field('dial.indices.numeralColor', z.union([hex, z.literal('match')])),
  an: field('dial.indices.indexRadius', z.number().finite().min(0.4).max(1.2)),
  ao: field('dial.indices.numeralSystem', z.enum(['arabic', 'roman']), { arabic: 1, roman: 2 }),
  ap: field('dial.indices.color', hex),
  aq: field('dial.indices.lumeColor', hex),
  ar: field('dial.indices.lumeEmission', hex),
  as: field('hands.lumeColor', hex),
  at: field('hands.lumeEmission', hex),
  au: field(
    'hands.hour',
    z
      .object({
        style: z.enum(['match', ...HAND_STYLES]),
        length: z.number().finite().min(0.65).max(1.35),
        width: z.number().finite().min(0.6).max(1.8),
      })
      .strict(),
  ),
  av: field(
    'hands.minute',
    z
      .object({
        style: z.enum(['match', ...HAND_STYLES]),
        length: z.number().finite().min(0.65).max(1.05),
        width: z.number().finite().min(0.6).max(1.8),
      })
      .strict(),
  ),
  aw: field('bezel.shape', z.enum(BEZEL_SHAPES)),
  ax: field('bezel.width', z.number().finite().min(0.7).max(1.8)),
  ay: field('bezel.height', z.number().finite().min(1).max(1.6)),
  az: field('bezel.finish', z.enum(BEZEL_FINISHES)),
  ba: field('case.lugJoin', z.enum(LUG_JOINS), { detached: 1, flush: 2, blended: 3 }),
  bc: field('dial.indices.indexLength', z.number().finite().min(0.5).max(2)),
  bd: field('dial.indices.indexWidth', z.number().finite().min(0.5).max(2)),
  be: field('dial.chapterRingColor', z.union([hex, z.literal('match')])),
  bf: field('details', detailsSchema),
  bk: field('dial.gloss', id, { matte: 1, satin: 2, gloss: 3 }),
  bn: field('case.treatment', id, { none: 1, 'pvd-black': 2, patina: 3 }),
  bp: field('bezel.treatment', z.enum(BEZEL_TREATMENTS)),
  bm: field('dial.indices.metal', z.enum(METAL_SHADES), {
    steel: 1,
    'gold-yellow': 2,
    'gold-rose': 3,
    blued: 4,
    black: 5,
  }),
  bl: field('hands.metal', z.enum(METAL_SHADES), {
    steel: 1,
    'gold-yellow': 2,
    'gold-rose': 3,
    blued: 4,
    black: 5,
  }),
  bg: field('strap.length', z.enum(['short', 'standard', 'long'])),
  bh: field('strap.taperMm', z.number().finite().min(0).max(6)),
  bi: field('strap.buckleFinish', z.enum(['case', 'steel', 'gold-yellow', 'gold-rose', 'black'])),
  bj: field(
    'case.construction',
    z
      .object({
        attachment: z.enum(['lugs', 'block', 'none']),
        dome: z.number().min(0).max(1),
        integration: z.number().min(0).max(1),
        lugWidthMm: z.number().min(1.2).max(5),
        taper: z.number().min(0).max(1),
        swell: z.number().min(0).max(1),
        tipRound: z.number().min(0).max(1),
        sectionRound: z.number().min(0).max(1).optional(),
        transition: z.number().min(0).max(1).optional(),
        underside: z.enum(['flat', 'curved']).optional(),
        tipThicknessMm: z.number().finite().min(0.6).max(25).optional(),
        tipOffsetMm: z.number().finite().min(-4).max(25).optional(),
        drop: z.number().min(0).max(1).optional(),
        pointThin: z.number().min(0).max(1).optional(),
        edge: z.enum(['sharp', 'chamfer', 'rounded']),
        edgeSizeMm: z.number().min(0.05).max(1.2),
        drilled: z.boolean(),
      })
      .strict(),
  ),
  // Contour dessiné dans le mode avancé ; `a` porte alors sa forme de départ.
  bs: field(
    'case.outline',
    z
      .object({
        base: id,
        nodes: z
          .array(z.array(z.number().finite().min(-3).max(3)).length(6))
          .min(4)
          .max(64),
        symmetry: z.object({ vertical: z.boolean(), horizontal: z.boolean() }).strict(),
      })
      .strict(),
  ),
};

/** UI edits and schema parsing insert detail keys in different orders. Give shared links
 * one representation for the same settings, without changing or validating their values. */
function orderedDetails(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(orderedDetails);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, orderedDetails(value[key])]),
  );
}

/** Small default-free payload; colors, Unicode text and unexposed options are retained. */
export function encodeConfigHash(config: WatchConfig): string {
  config = normalizeNumerals(normalizeLume(config));
  // Un contour dessiné voyage avec sa forme de départ ; la clé `outline-…` reste locale.
  if (config.case.outline && isOutlineShape(config.case.shape))
    config = { ...config, case: { ...config.case, shape: config.case.outline.base } };
  else if (config.case.outline) {
    const { outline: stale, ...rest } = config.case;
    void stale;
    config = { ...config, case: rest };
  }
  config = { ...config, details: cleanDetails(config.details) };
  const payload: Record<string, unknown> = {};
  for (const [key, descriptor] of Object.entries(FIELDS_V1)) {
    const raw = getAtPath(config, descriptor.path);
    const value = descriptor.path === 'details' ? orderedDetails(raw) : raw;
    if (JSON.stringify(value) === JSON.stringify(getAtPath(V1_DEFAULTS, descriptor.path))) continue;
    // A construction that a link without one decodes to anyway (the default drawing,
    // normalized for this case) is left out: lugless and integrated cases stay short.
    if (
      descriptor.path === 'case.construction' &&
      JSON.stringify(value) ===
        JSON.stringify(
          caseConstruction({
            ...config,
            case: { ...config.case, construction: V1_DEFAULTS.case.construction },
          }),
        )
    )
      continue;
    payload[key] = descriptor.bit
      ? value
        ? 1
        : 0
      : typeof value === 'string' && descriptor.ids && Object.hasOwn(descriptor.ids, value)
        ? descriptor.ids[value]
        : value;
  }
  return encodeLinkPayload(payload);
}

/** What went wrong with a link; the interface words it in the visitor's language. */
export type LinkNotice = '' | 'invalid' | 'adjusted' | 'unsupported';

export interface ConfigLink {
  config: WatchConfig;
  notice: LinkNotice;
}

const INVALID = 'invalid';
const ADJUSTED = 'adjusted';

/** New catalog identifiers can travel literally until a later wire version assigns a token. */
function catalogContains(catalog: Catalog, path: string, value: string): boolean {
  return catalog.rows.some((row) =>
    row.variants.some((variant) => {
      if (row.path === path) return variant.value === value;
      return (
        path.startsWith(`${row.path}.`) &&
        getAtPath(variant.value, path.slice(row.path.length + 1)) === value
      );
    }),
  );
}

export function decodeConfigHash(hash: string, catalog: Catalog): ConfigLink {
  const fallback = (notice: LinkNotice): ConfigLink => ({ config: defaultConfig(), notice });
  if (!hash || hash === '#') return fallback('');
  if (!hash.startsWith(V1_PREFIX) && !hash.startsWith(V2_PREFIX)) return fallback('unsupported');
  if (hash.length > MAX_HASH_LENGTH) return fallback(INVALID);
  try {
    const payload = decodeLinkPayload(hash);
    if (!isPlainObject(payload)) return fallback(INVALID);
    let config = structuredClone(V1_DEFAULTS);
    let adjusted = false;
    const fields = new Map(Object.entries(FIELDS_V1));
    for (const [key, raw] of Object.entries(payload)) {
      const descriptor = fields.get(key);
      if (!descriptor) {
        adjusted = true;
        continue;
      }
      let value = raw;
      if (descriptor.bit && (raw === 0 || raw === 1)) value = raw === 1;
      if (descriptor.ids) {
        if (typeof raw === 'number')
          value = Object.keys(descriptor.ids).find((name) => descriptor.ids![name] === raw);
        if (
          typeof value === 'string' &&
          !Object.hasOwn(descriptor.ids, value) &&
          !catalogContains(catalog, descriptor.path, value)
        ) {
          adjusted = true;
          continue;
        }
      }
      const checked = descriptor.schema.safeParse(value);
      if (!checked.success) {
        adjusted = true;
        continue;
      }
      // A construction is a complete drawing. Replacing it also lets the
      // normalizer distinguish older profiles from newly introduced defaults.
      config =
        descriptor.path === 'case.construction'
          ? { ...config, case: { ...config.case, construction: checked.data as CaseConstruction } }
          : setAtPath(config, descriptor.path, checked.data);
    }
    // Crown guards are part of the case now: the former crown style becomes a
    // fluted head with guards, so older links keep exactly the same watch.
    if (config.crown.style === 'guarded')
      config = { ...config, crown: { ...config.crown, style: 'fluted', guard: true } };
    config = { ...config, case: { ...config.case, construction: caseConstruction(config) } };
    adjusted ||= [config.hands, config.dial.indices].some(
      (part) => Boolean(part.lume) && !lumePigment(part.lume),
    );
    return {
      config: withRegisteredOutline(withoutSeconds(normalizeNumerals(normalizeLume(config)))),
      notice: adjusted ? ADJUSTED : '',
    };
  } catch {
    return fallback(INVALID);
  }
}

/** Existing prototype URLs remain readable; an explicit hash always takes priority. */
export function readConfigUrl(url: URL, catalog: Catalog): ConfigLink {
  if (url.hash && url.hash !== '#') return decodeConfigHash(url.hash, catalog);
  const pilot = url.searchParams.get('pilot');
  return {
    config:
      pilot === 'black'
        ? blackTonneauPilot()
        : pilot === 'cushion'
          ? cushionPilot()
          : defaultConfig(),
    notice: '',
  };
}

/**
 * A received link opens on the 3D preview. The marker belongs to shared links only: it is
 * read once at load, then the address bar drops it, so a reload of one's own page does not
 * keep jumping into the preview.
 */
const PREVIEW_PARAM = 'view';
const PREVIEW_VALUE = '3d';
/** Identifies one share (mesure d'audience): read at load, then dropped like the marker. */
const SHARE_PARAM = 's';

/** Preserve route and unrelated diagnostics; the pilot name no longer owns the configuration. */
export function configUrl(config: WatchConfig, source: URL): URL {
  const url = new URL(source.href);
  url.searchParams.delete('pilot');
  url.searchParams.delete(PREVIEW_PARAM);
  url.searchParams.delete(SHARE_PARAM);
  url.hash = encodeConfigHash(config);
  return url;
}

/**
 * The link handed to someone else: the configuration, opening on the 3D preview. `shareId`
 * tells the visits that link brings apart from other shares of the same watch.
 */
export function shareUrl(config: WatchConfig, source: URL, shareId?: string): URL {
  const url = configUrl(config, source);
  url.searchParams.set(PREVIEW_PARAM, PREVIEW_VALUE);
  if (shareId) url.searchParams.set(SHARE_PARAM, shareId);
  return url;
}

/** The share a received link comes from, if it carries one. */
export function sharedLinkId(url: URL): string | null {
  const id = url.searchParams.get(SHARE_PARAM);
  return id && /^[a-z0-9]{1,24}$/.test(id) ? id : null;
}

export function opensPreview(url: URL): boolean {
  return url.searchParams.get(PREVIEW_PARAM) === PREVIEW_VALUE;
}
