/**
 * Mesure d'audience PostHog : visites, options choisies et partages.
 *
 * Le consentement décide de la façon de mesurer, pas de l'existence de la mesure :
 * - accepté : PostHog garde un identifiant de visiteur (cookie et stockage local), ce qui
 *   relie les visites d'une même personne ;
 * - refusé, ou pas encore de réponse : mode sans cookie de PostHog. Rien n'est écrit dans le
 *   navigateur (hors le choix lui-même) ; les visites sont comptées anonymement par un hachage
 *   calculé sur les serveurs de PostHog, renouvelé chaque jour.
 *
 * Le SDK n'est chargé qu'après le premier affichage, et seulement en production (jamais dans
 * les tests automatisés). VITE_POSTHOG_KEY : clé publique du projet (`phc_…`).
 */
import type { PostHog, Properties } from 'posthog-js';
import { internalVisitor } from './internal';

const KEY = (import.meta.env.VITE_POSTHOG_KEY as string | undefined) ?? '';
const HOST =
  (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || 'https://eu.i.posthog.com';
/** Mesure aussi en développement (vérification locale de l'intégration). */
const DEV = import.meta.env.VITE_POSTHOG_DEV === 'true';

export const analyticsEnabled =
  KEY.startsWith('phc_') &&
  (import.meta.env.PROD || DEV) &&
  typeof navigator !== 'undefined' &&
  !navigator.webdriver &&
  !internalVisitor;

export type Consent = 'granted' | 'denied' | 'pending';
const CONSENT_KEY = 'epure:cookies:v1';

function readConsent(): Consent {
  try {
    const stored = localStorage.getItem(CONSENT_KEY);
    return stored === 'granted' || stored === 'denied' ? stored : 'pending';
  } catch {
    return 'pending';
  }
}

/** Choix du visiteur ; `asking` : le bandeau rouvert depuis le pied de page. */
export const cookies = $state({ consent: readConsent(), asking: false });

let posthog: PostHog | null = null;
const queue: ((ph: PostHog) => void)[] = [];

function withPostHog(run: (ph: PostHog) => void) {
  if (!analyticsEnabled) return;
  if (posthog) run(posthog);
  else queue.push(run);
}

function applyConsent(ph: PostHog, consent: Consent) {
  // Sans réponse, on mesure comme après un refus : sans cookie.
  if (consent === 'granted') ph.opt_in_capturing({ captureEventName: false });
  else ph.opt_out_capturing();
}

/**
 * Charge PostHog et compte la visite. `landing` : ce que l'adresse d'arrivée apprend
 * (configuration reçue par lien, partage d'origine).
 */
export function startAnalytics(landing: Properties) {
  if (!analyticsEnabled) return;
  void import('posthog-js').then(({ default: ph }) => {
    ph.init(KEY, {
      api_host: HOST,
      defaults: '2026-08-30',
      // Cookies seulement après accord ; sinon, mesure anonyme sans cookie.
      cookieless_mode: 'on_reject',
      opt_out_capturing_by_default: true,
      opt_out_persistence_by_default: true,
      person_profiles: 'identified_only',
      // La configuration change l'adresse à chaque option (replaceState) : une seule page vue
      // par visite, les choix arrivent en événements.
      capture_pageview: false,
      capture_pageleave: true,
      // Les clics utiles sont nommés plus bas ; le reste (canvas 3D, grille) serait du bruit.
      autocapture: false,
      disable_session_recording: true,
      disable_surveys: true,
    });
    applyConsent(ph, cookies.consent);
    ph.capture('$pageview', landing);
    posthog = ph;
    for (const run of queue.splice(0)) run(ph);
  });
  addEventListener('pagehide', flushVariant);
}

export function setConsent(consent: 'granted' | 'denied') {
  cookies.consent = consent;
  cookies.asking = false;
  try {
    localStorage.setItem(CONSENT_KEY, consent);
  } catch {
    // Navigation privée stricte : le choix vaut pour la page ouverte.
  }
  withPostHog((ph) => {
    applyConsent(ph, consent);
    ph.capture('cookie_consent', { consent });
  });
}

export function track(event: string, properties?: Properties) {
  withPostHog((ph) => ph.capture(event, properties));
}

/**
 * Configuration en cours, jointe à chaque événement suivant (dont la sortie de page, qui
 * porte donc la montre telle qu'elle était au départ du visiteur).
 */
export function setConfiguration(code: string, selection: Record<string, string>) {
  const properties: Properties = { config_code: code };
  for (const [row, variant] of Object.entries(selection)) properties[`cfg_${row}`] = variant;
  withPostHog((ph) => ph.register(properties));
}

/*
 * Option choisie : parcourir une ligne aux flèches applique chaque variante au passage. On ne
 * garde que celle où le visiteur s'arrête (1,5 s), ou la dernière avant de changer de ligne.
 */
let pendingVariant: { row: string; variant: string } | null = null;
let variantTimer: ReturnType<typeof setTimeout> | undefined;

function flushVariant() {
  clearTimeout(variantTimer);
  if (!pendingVariant) return;
  track('variant_selected', pendingVariant);
  pendingVariant = null;
}

export function trackVariant(row: string, variant: string) {
  if (!analyticsEnabled) return;
  if (pendingVariant && pendingVariant.row !== row) flushVariant();
  pendingVariant = { row, variant };
  clearTimeout(variantTimer);
  variantTimer = setTimeout(flushVariant, 1500);
}

/** Identifiant court d'un partage : relie le lien envoyé aux visites qu'il amène. */
export function newShareId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .slice(0, 10);
}
