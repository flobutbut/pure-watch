/** Constantes visuelles partagées par les vues 3D et vectorielle (sans Three.js). */
import type { Verdict } from './bench';

/** Opacité des éléments non sélectionnés. */
export const GHOST_OPACITY = 0.18;

/** Couleur de l'enveloppe du mouvement selon le verdict du bench. */
export const ENVELOPE_COLORS: Record<Verdict, string> = {
  pass: '#1f8a4c',
  fail: '#d1293d',
  check: '#8a8a86',
};
