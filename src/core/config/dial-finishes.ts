/**
 * Surface du cadran en trois réglages (documentation/correspondance-finitions-cadran.md) :
 * la matière, la texture et la brillance. Le rendu, lui, garde un identifiant unique par
 * aspect étudié (`dialFinish`), que seule cette traduction connaît.
 */

/** Métal coloré, ou matière à teinte propre. */
export const DIAL_MATERIALS = ['metal', 'mother-of-pearl', 'oil'] as const;
export type DialMaterial = (typeof DIAL_MATERIALS)[number];
export function isDialMaterial(value: unknown): value is DialMaterial {
  return (DIAL_MATERIALS as readonly unknown[]).includes(value);
}

/** Trois niveaux, du plus diffus au plus net. Sur l'uni, Brillant est le laqué. */
export const DIAL_GLOSSES = ['matte', 'satin', 'gloss'] as const;
export type DialGloss = (typeof DIAL_GLOSSES)[number];
export function isDialGloss(value: unknown): value is DialGloss {
  return (DIAL_GLOSSES as readonly unknown[]).includes(value);
}

/** Wire identifiers of the textures in configuration links. Append; never renumber. */
export const DIAL_TEXTURE_IDS = {
  plain: 1,
  sunburst: 2,
  grained: 3,
  guilloche: 4,
  'clous-de-paris': 10,
  linen: 11,
  concentric: 12,
  'vertical-brushed': 13,
  hammered: 14,
  leather: 15,
  'circular-brushed': 16,
  tapisserie: 17,
  waves: 18,
  scales: 19,
  topographic: 20,
  'guilloche-woven-3': 21,
  'guilloche-chevron': 22,
  'guilloche-spiral-diamonds': 23,
  'guilloche-honeycomb': 24,
  'guilloche-rice': 25,
  'guilloche-fans': 26,
  perlage: 27,
  azure: 28,
  'guilloche-checkerboard': 29,
  'guilloche-curved-rays': 30,
  'guilloche-barley': 31,
  'guilloche-scallops': 32,
} as const;
export type DialTexture = keyof typeof DIAL_TEXTURE_IDS;
export const DIAL_TEXTURES = Object.keys(DIAL_TEXTURE_IDS) as DialTexture[];
export function isDialTexture(value: unknown): value is DialTexture {
  return typeof value === 'string' && Object.hasOwn(DIAL_TEXTURE_IDS, value);
}

/** Familles de textures, dans l'ordre où la grille et le panneau les présentent. */
export const DIAL_TEXTURE_GROUPS = {
  plain: ['plain'],
  brushed: ['sunburst', 'concentric', 'vertical-brushed', 'circular-brushed'],
  guilloche: [
    'guilloche',
    'guilloche-woven-3',
    'guilloche-chevron',
    'guilloche-spiral-diamonds',
    'guilloche-honeycomb',
    'guilloche-rice',
    'guilloche-fans',
    'guilloche-checkerboard',
    'guilloche-curved-rays',
    'guilloche-barley',
    'guilloche-scallops',
  ],
  motif: [
    'grained',
    'perlage',
    'clous-de-paris',
    'tapisserie',
    'waves',
    'scales',
    'hammered',
    'topographic',
  ],
  material: ['linen', 'leather'],
  /** Réservé à l'anneau, aux sous-cadrans et à la réserve. */
  secondary: ['azure'],
} as const satisfies Record<string, readonly DialTexture[]>;

/**
 * Niveau qui reproduit exactement l'aspect étudié de chaque texture : c'est le rendu
 * enregistré par `dial-finish-snapshot.test.ts`. Les autres niveaux s'en écartent.
 */
export const REFERENCE_GLOSS: Readonly<Record<DialTexture, DialGloss>> = {
  plain: 'matte',
  sunburst: 'satin',
  grained: 'satin',
  guilloche: 'satin',
  'clous-de-paris': 'satin',
  linen: 'matte',
  concentric: 'satin',
  'vertical-brushed': 'satin',
  hammered: 'satin',
  leather: 'matte',
  'circular-brushed': 'satin',
  tapisserie: 'satin',
  waves: 'satin',
  scales: 'satin',
  topographic: 'matte',
  'guilloche-woven-3': 'satin',
  'guilloche-chevron': 'satin',
  'guilloche-spiral-diamonds': 'satin',
  'guilloche-honeycomb': 'satin',
  'guilloche-rice': 'satin',
  'guilloche-fans': 'satin',
  'guilloche-checkerboard': 'satin',
  'guilloche-curved-rays': 'satin',
  'guilloche-barley': 'satin',
  'guilloche-scallops': 'satin',
  perlage: 'satin',
  azure: 'satin',
};

/** Ce que le cadran décrit, tel que le lisent le rendu et l'interface. */
export interface DialSurfaceChoice {
  material?: string;
  texture: string;
  gloss?: string;
}

/**
 * Identifiant de rendu d'une surface : l'aspect étudié auquel elle correspond. La nacre et
 * l'huile ont le leur ; l'uni brillant est le laqué ; les autres gardent leur texture.
 */
export function dialFinish(surface: DialSurfaceChoice): string {
  if (surface.material === 'mother-of-pearl') return 'iridescent-pearl';
  if (surface.material === 'oil') return 'iridescent-oil';
  if (surface.texture === 'plain' || !isDialTexture(surface.texture))
    return surface.gloss === 'gloss' ? 'lacquer' : 'matte';
  return surface.texture;
}

/** Une matière à teinte propre ignore la couleur, la texture et la brillance choisies. */
export function hasOwnSurface(surface: { material?: string }): boolean {
  return surface.material === 'mother-of-pearl' || surface.material === 'oil';
}

/** Brillance effective : celle choisie, sinon celle de référence de la texture. */
export function dialGloss(surface: DialSurfaceChoice): DialGloss {
  if (isDialGloss(surface.gloss)) return surface.gloss;
  return isDialTexture(surface.texture) ? REFERENCE_GLOSS[surface.texture] : 'matte';
}
