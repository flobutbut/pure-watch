import type { HexColor, WatchConfig } from './types';
import { chronograph, COUNTER_DISCS } from './chronograph';
import { getAtPath } from './path';
import { effectiveDialColor, printInk } from './dial';
import { ringToneColor } from './dial-ring';
import { dialGloss } from './dial-finishes';

/** Existing panda colours remain the fallback when no custom sub-dial colour is selected. */
export function subdialBaseColor(config: WatchConfig): string {
  const counters = chronograph(config)?.counters;
  return counters && counters !== 'match'
    ? COUNTER_DISCS[counters].color
    : effectiveDialColor(config.dial);
}

/**
 * A separate, circular surface, centred on each sub-dial's own pivot. Each of material,
 * texture and gloss left unset follows the main dial; with none set, the sub-dial follows it
 * entirely. A texture chosen without a gloss takes that texture's reference gloss.
 */
export function subdialAppearance(
  config: WatchConfig,
  fallback = subdialBaseColor(config),
  inheritLegacy = true,
) {
  const settings = config.details?.subdials;
  const chosen = Boolean(settings?.material || settings?.texture || settings?.gloss);
  const panda = chronograph(config)?.counters;
  // Azure small seconds and panda counters bring their own surface until one is chosen.
  const azure =
    !chosen &&
    inheritLegacy &&
    (getAtPath(config, 'complications.small-seconds.style') === 'azure' ||
      Boolean(panda && panda !== 'match'));
  const customColor = Boolean(settings?.color && settings.color !== 'match');
  const customSurface = Boolean(settings?.surface && Object.keys(settings.surface).length);
  const customFinish = chosen || azure || customColor || customSurface;
  const color = customColor ? settings!.color! : fallback;
  const texture = settings?.texture ?? (azure ? 'azure' : config.dial.texture);
  const materialConfig: WatchConfig = {
    ...config,
    dial: {
      ...config.dial,
      shape: customFinish ? 'round' : config.dial.shape,
      material: settings?.material ?? (azure ? 'metal' : config.dial.material),
      texture,
      gloss:
        settings?.gloss ??
        (settings?.texture || azure ? dialGloss({ texture }) : config.dial.gloss),
      color: color as HexColor,
    },
    details: {
      ...config.details,
      dial: settings?.surface ?? (chosen || azure ? undefined : config.details?.dial),
    },
  };
  return {
    config: materialConfig,
    color: effectiveDialColor(materialConfig.dial),
    customFinish,
    customColor,
  };
}

/** The reserve has a separate surface and keeps the main dial as its historical fallback. */
export function reserveAppearance(config: WatchConfig) {
  return subdialAppearance(
    { ...config, details: { ...config.details, subdials: config.details?.reserve } },
    effectiveDialColor(config.dial),
    false,
  );
}

/** Print colours follow the actual mini-dial surface until explicitly customised. */
export function subdialInk(config: WatchConfig, reserve = false) {
  const settings = reserve ? config.details?.reserve : config.details?.subdials;
  return settings?.ink && settings.ink !== 'auto'
    ? settings.ink
    : printInk((reserve ? reserveAppearance(config) : subdialAppearance(config)).color);
}

/** The ring is its own surface: ton sur ton by default, the dial finish unless chosen. */
export function ringAppearance(config: WatchConfig) {
  const ring = config.details?.ring ?? undefined;
  return subdialAppearance(
    {
      ...config,
      details: {
        ...config.details,
        subdials: ring && {
          material: ring.material,
          texture: ring.texture,
          gloss: ring.gloss,
          color: ring.color,
          surface: ring.surface,
        },
      },
    },
    ringToneColor(config),
    false,
  );
}

/** Print on the ring follows its surface until explicitly customised. */
export function ringInk(config: WatchConfig) {
  const ink = config.details?.ring?.ink;
  return ink && ink !== 'auto' ? ink : printInk(ringAppearance(config).color);
}
