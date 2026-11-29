/** Noms du catalogue dans la langue de l'interface : textures et polices du cadran. */
import rawCatalog from '../../data/catalog.json';
import { CATALOG_EN } from '../../core/i18n/catalog-en';
import type { Locale } from '../../core/i18n/locale';
import { MESSAGES } from '../../core/i18n/messages';

export function dialTextureName(texture: string, locale: Locale): string {
  if (texture === 'azure') return MESSAGES[locale].colors.azureFinish;
  const variant = rawCatalog.rows
    .find((row) => row.id === 'dial-texture')
    ?.variants.find((v) => v.value === texture);
  if (!variant) return texture;
  return locale === 'fr'
    ? variant.i18n.name
    : (CATALOG_EN['dial-texture']?.variants?.[variant.id] ?? variant.i18n.name);
}

/** Polices du cadran, dans l'ordre et la langue du catalogue (ligne Police des chiffres). */
export function dialFontOptions(locale: Locale): { value: string; label: string }[] {
  const variants = rawCatalog.rows.find((row) => row.id === 'numeral-font')?.variants ?? [];
  return variants.map((variant) => ({
    value: String(variant.value),
    label:
      locale === 'fr'
        ? variant.i18n.name
        : (CATALOG_EN['numeral-font']?.variants?.[variant.id] ?? variant.i18n.name),
  }));
}
