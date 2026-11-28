<script lang="ts">
  import type { WatchConfig, HexColor } from '../../core/config/types';
  import type { WatchDetails } from '../../core/config/details';
  import { subdialInk } from '../../core/config/subdials';
  import { powerReserve } from '../../core/config/power-reserve';
  import { normalizeHex } from '../../core/config/colors';
  import { CUSTOM } from './ColorField.svelte';
  import TintRow from './TintRow.svelte';
  import TextRow from '../kit/TextRow.svelte';
  import SettingGroup from '../kit/SettingGroup.svelte';
  import { DETAIL_SETTINGS } from './detail-settings';
  import { i18n, t } from '../i18n.svelte';

  let {
    config,
    value,
    reserve = false,
    presets,
    onchange,
    oncommit,
  }: {
    config: WatchConfig;
    value: WatchDetails;
    reserve?: boolean;
    presets: { name: string; color: string }[];
    onchange: (value: WatchDetails) => void;
    oncommit: () => void;
  } = $props();
  const m = $derived(DETAIL_SETTINGS[i18n.locale]);
  const section = $derived(reserve ? 'reserve' : 'subdials');
  const ink = $derived(value[section]?.ink ?? 'auto');
  const scale = $derived(powerReserve(config)?.style);
  function patch(data: { ink?: HexColor | 'auto'; lowColor?: HexColor | 'auto'; label?: string }) {
    onchange({ ...value, [section]: { ...value[section], ...data } });
  }
</script>

{#snippet autoColor(
  label: string,
  value: string,
  fallback: string,
  set: (value: HexColor | 'auto') => void,
)}
  <TintRow
    {label}
    value={value === 'auto' ? fallback : value}
    source={value === 'auto' ? 'auto' : CUSTOM}
    sources={[{ value: 'auto', label: m.auto }]}
    onsource={(mode) => set(mode === 'auto' ? 'auto' : normalizeHex(fallback)!)}
    {presets}
    onchange={set}
    {oncommit}
  />
{/snippet}

<section aria-label={m.miniPrint}>
  <h3>{m.miniPrint}</h3>
  <SettingGroup>
    {@render autoColor(
      reserve ? m.reserveInk : m.miniInk,
      ink,
      subdialInk(config, reserve),
      (ink) => patch({ ink }),
    )}
    {#if reserve && (scale === 'segments' || scale === 'fuel')}
      {@render autoColor(m.low, value.reserve?.lowColor ?? 'auto', '#D2352B', (lowColor) =>
        patch({ lowColor }),
      )}
    {/if}
    {#if reserve && scale === 'arc'}
      <TextRow
        label={m.label}
        value={value.reserve?.label ?? 'RÉSERVE'}
        maxLength={24}
        empty={t().settings.noText}
        onchange={(label) => patch({ label })}
        {oncommit}
      />
    {/if}
  </SettingGroup>
</section>

<style>
  section {
    display: grid;
    gap: 17px;
    margin: 20px 0;
    border-top: 1px solid var(--control-line);
    padding-top: 18px;
    min-width: 0;
  }
  h3 {
    font-size: var(--text-m);
    margin: 0;
    font-weight: 600;
  }
</style>
