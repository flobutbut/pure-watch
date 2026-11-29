/**
 * Nuancier métal unique (documentation/capacites-pieces.md) : une teinte de référence par
 * métal, la même pour le boîtier, les aiguilles, puis les index, les chiffres, la boucle et
 * le bracelet à mesure qu'ils migrent. L'acier et les ors sont ceux du boîtier, validés dans
 * les études de rendu ; l'acier bleui et le noir viennent des aiguilles.
 *
 * La teinte perçue dépend ensuite de la finition (poli, satiné) et de l'éclairage : ce
 * nuancier ne fixe que la couleur de base du métal.
 */
import type { HexColor } from './types';

export const METAL_SHADES = ['steel', 'gold-yellow', 'gold-rose', 'blued', 'black'] as const;
export type MetalShade = (typeof METAL_SHADES)[number];

export const METAL_SHADE_COLORS: Readonly<Record<MetalShade, HexColor>> = {
  steel: '#C9CED6',
  'gold-yellow': '#E6C068',
  'gold-rose': '#E8B09B',
  blued: '#253F79',
  black: '#292E35',
};

export function isMetalShade(value: unknown): value is MetalShade {
  return (METAL_SHADES as readonly unknown[]).includes(value);
}

/** Teinte de base d'un métal du nuancier ; l'acier par défaut. */
export function metalShadeColor(shade: string | undefined): HexColor {
  return isMetalShade(shade) ? METAL_SHADE_COLORS[shade] : METAL_SHADE_COLORS.steel;
}
