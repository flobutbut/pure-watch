import type { ColorTarget } from '../../core/config/colors';
import { hasIntrinsicColor } from '../../core/config/dial';
import { dateComplication } from '../../core/config/date';
import { dialRing } from '../../core/config/dial-ring';
import type { WatchConfig } from '../../core/config/types';

/** The colour or settings panel a row's label offers, when its part is shown. */
export function colorForRow(id: string, config: WatchConfig): ColorTarget | null {
  switch (id) {
    case 'strap':
      return 'strap';
    case 'chapter-ring':
      return 'chapterRing';
    case 'lugs':
      return null;
    case 'bezel':
      return 'bezel';
    // One entry to the dial panel, on the texture row. The material row only shows that a
    // natural material (mother-of-pearl, oil) sets its own tint: the texture row is hidden then.
    case 'dial-material':
      return hasIntrinsicColor(config.dial) ? 'dial' : null;
    case 'dial-texture':
      return 'dial';
    case 'hands':
      return 'hands';
    case 'seconds':
      return config.hands.second.style !== 'none' &&
        !config.complications.some((c) => c.type === 'small-seconds')
        ? 'seconds'
        : null;
    case 'rehaut':
    case 'rehaut-scale':
      return 'rehaut';
    case 'power-reserve':
    case 'power-reserve-style':
      return config.complications.some((c) => c.type === 'power-reserve') ? 'powerReserve' : null;
    case 'small-seconds':
    case 'small-seconds-style':
      return config.complications.some((c) => c.type === 'small-seconds') ? 'subdials' : null;
    case 'chronograph':
    case 'chronograph-counters':
      return config.complications.some((c) => c.type === 'chronograph') ? 'subdials' : null;
    case 'date':
    case 'date-window':
    case 'date-disc':
    case 'date-loupe':
      return dateComplication(config) ? 'date' : null;
    case 'dial-ring':
      return dialRing(config) ? 'ring' : null;
    case 'numerals':
      return 'markers';
    case 'indices':
      return 'indices';
    default:
      return null;
  }
}

/**
 * The settings panel the preview shows beside the watch for a row: its colour or settings
 * panel, or the case dimensions.
 */
export function settingsForRow(id: string, config: WatchConfig): ColorTarget | 'dimensions' | null {
  if (['case-size', 'case-shape'].includes(id)) return 'dimensions';
  return colorForRow(id, config);
}
