/**
 * Bench de mouvements : chaque calibre connu face à la configuration, et le choix
 * automatique du calibre qui passe quand la montre change.
 */
import { movementFit, type Fit, type MovementFit } from '../core/movement/compatibility';
import { MOVEMENTS, type MovementSpec } from '../core/movement/movements';
import { formatNumber } from '../core/i18n/locale';
import type { WatchConfig } from '../core/config/types';

/** Ce que le bench affiche : le calibre passe, ne passe pas, ou ses cotes manquent. */
export type Verdict = 'pass' | 'fail' | 'check';

export const VERDICT_LABEL: Record<Verdict, string> = {
  pass: 'Passe',
  fail: 'Ne passe pas',
  check: 'À vérifier',
};

export function verdict(fit: Fit): Verdict {
  return fit === 'no' ? 'fail' : fit === 'check' ? 'check' : 'pass';
}

export interface BenchEntry extends MovementFit {
  verdict: Verdict;
  /** Cotes et affichage, en une ligne. */
  summary: string;
}

const n = (value: number, digits = 2) => formatNumber(value, 'fr', digits);

export function movementSummary(movement: MovementSpec): string {
  const calendar =
    movement.calendar === 'date'
      ? 'date à 3 h'
      : movement.calendar === 'day-date'
        ? 'jour et date'
        : movement.calendar === 'none'
          ? 'sans date'
          : '';
  if (movement.diameterMm === undefined || movement.heightMm === undefined)
    return 'Générique · cotes selon modèle';
  return [`Ø ${n(movement.diameterMm, 1)} · h ${n(movement.heightMm)}`, calendar]
    .filter(Boolean)
    .join(' · ');
}

/** Les calibres du bench, dans l'ordre du catalogue des mouvements. */
export function bench(config: WatchConfig): BenchEntry[] {
  return Object.values(MOVEMENTS).map((movement) => {
    const fit = movementFit(config, movement);
    return { ...fit, verdict: verdict(fit.fit), summary: movementSummary(movement) };
  });
}

/**
 * Calibre à monter quand le bench bascule automatiquement : celui qui passe avec le moins
 * d'adaptations (sans adaptation d'abord). Celui de la montre est gardé s'il fait aussi bien.
 * Si aucun ne passe, la montre garde le sien : l'enveloppe rouge le montre.
 */
export function autoMovement(config: WatchConfig): string {
  const score = (entry: BenchEntry) => (entry.fit === 'ok' ? 0 : 100) + entry.notes.length;
  const passing = bench(config).filter((entry) => entry.verdict === 'pass');
  if (!passing.length) return config.movement;
  const best = Math.min(...passing.map(score));
  const current = passing.find((entry) => entry.movement.id === config.movement);
  if (current && score(current) === best) return config.movement;
  return passing.find((entry) => score(entry) === best)!.movement.id;
}

/** La montre avec son calibre choisi par le bench (même objet si rien ne change). */
export function withAutoMovement(config: WatchConfig): WatchConfig {
  const movement = autoMovement(config);
  return movement === config.movement ? config : { ...config, movement };
}

/** Étiquette de l'enveloppe : « NH35A · Ø 27,4 × 5,32 mm · passe ». */
export function envelopeLabel(entry: BenchEntry): string {
  const { movement } = entry;
  const short = movement.name.replace(/^Seiko\s+/, '');
  const size =
    movement.diameterMm !== undefined && movement.heightMm !== undefined
      ? ` · Ø ${n(movement.diameterMm, 1)} × ${n(movement.heightMm)} mm`
      : '';
  return `${short}${size} · ${VERDICT_LABEL[entry.verdict].toLowerCase()}`;
}
