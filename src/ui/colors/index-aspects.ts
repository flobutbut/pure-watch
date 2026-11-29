/** Nom d'un aspect d'index (teinte de métal, laque ou impression), dans une langue. */
import type { IndexAspect } from '../../core/config/colors';
import type { Locale } from '../../core/i18n/locale';
import { MESSAGES } from '../../core/i18n/messages';

export function indexAspectLabel(aspect: IndexAspect, locale: Locale): string {
  const words = MESSAGES[locale].settings;
  return aspect === 'lacquer' || aspect === 'print'
    ? words.indexMaterials[aspect]
    : words.metals[aspect];
}
