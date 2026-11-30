/**
 * Visites de l'auteur, exclues de la mesure d'audience (PostHog et Vercel Web Analytics).
 *
 * Ouvrir le site une fois avec `?interne` marque ce navigateur ; `?interne=non` le démarque.
 * Le marqueur est retiré de l'adresse aussitôt lu : il ne finit pas dans un lien partagé.
 */
const PARAM = 'interne';
const STORAGE_KEY = 'epure:internal:v1';

function readInternal(): boolean {
  if (typeof location === 'undefined') return false;
  const url = new URL(location.href);
  const mark = url.searchParams.get(PARAM);
  try {
    if (mark !== null) {
      if (mark === 'non' || mark === 'no' || mark === '0') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, '1');
      url.searchParams.delete(PARAM);
      history.replaceState(history.state, '', url);
    }
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    // Stockage indisponible : le marqueur vaut pour cette page seulement.
    return mark !== null && mark !== 'non' && mark !== 'no' && mark !== '0';
  }
}

/** Ce navigateur appartient à l'auteur : rien n'est mesuré. */
export const internalVisitor = readInternal();
