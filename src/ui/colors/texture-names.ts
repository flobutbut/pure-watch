/** Noms des textures de cadran, dans la langue de l'interface (catalogue, ligne Texture). */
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
