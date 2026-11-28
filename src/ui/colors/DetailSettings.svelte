<script lang="ts">
  import type { WatchConfig } from '../../core/config/types';
  import type { WatchDetails } from '../../core/config/details';
  import { i18n } from '../i18n.svelte';
  import { DETAIL_SETTINGS } from './detail-settings';
  import DetailRange from './DetailRange.svelte';
  import { SCALE_LABELS } from './scale-labels';
  let {
    target,
    config,
    value,
    onchange,
  }: {
    /**
     * Dimensions only: the dial's fumé and grain, and the rehaut's ink and accent, are lines
     * of the generic panel (PartSettings).
     */
    target: 'rehaut' | 'powerReserve';
    config: WatchConfig;
    value: WatchDetails;
    onchange: (value: WatchDetails) => void;
  } = $props();
  const m = $derived(DETAIL_SETTINGS[i18n.locale]);
  const rehaut = $derived(value.rehaut ?? {});
  const reserve = $derived(value.reserve ?? {});
  function patch<K extends 'rehaut' | 'reserve'>(
    section: K,
    data: Partial<NonNullable<WatchDetails[K]>>,
  ) {
    onchange({ ...value, [section]: { ...value[section], ...data } });
  }
</script>

<section class="detail-settings" aria-label={target === 'rehaut' ? m.print : m.reserve}>
  <h3>{target === 'rehaut' ? m.print : m.reserve}</h3>
  {#if target === 'rehaut'}
    <!-- Ink and accent are tint lines of the rehaut panel (PartSettings). -->
    <DetailRange
      label={SCALE_LABELS[i18n.locale].length}
      value={rehaut.tickLength ?? 1}
      min={0.5}
      max={1.6}
      onchange={(tickLength) => patch('rehaut', { tickLength })}
    />
    {#if ['five-minute', '24h', 'tachymeter'].includes(config.rehaut.scale)}
      <DetailRange
        label={m.labelSize}
        value={rehaut.labelSize ?? 1}
        min={0.6}
        max={1.6}
        onchange={(labelSize) => patch('rehaut', { labelSize })}
      />
    {/if}
    <DetailRange
      label={m.lineWidth}
      value={rehaut.lineWidth ?? 1}
      min={0.5}
      max={2}
      onchange={(lineWidth) => patch('rehaut', { lineWidth })}
    />
  {:else}
    <DetailRange
      label={m.size}
      value={reserve.size ?? 1}
      min={0.65}
      max={1.4}
      onchange={(size) => patch('reserve', { size })}
    />
    <DetailRange
      label={m.x}
      value={reserve.offsetX ?? 0}
      min={-0.2}
      max={0.2}
      onchange={(offsetX) => patch('reserve', { offsetX })}
    />
    <DetailRange
      label={m.y}
      value={reserve.offsetY ?? 0}
      min={-0.2}
      max={0.2}
      onchange={(offsetY) => patch('reserve', { offsetY })}
    />
  {/if}
</section>

<style>
  .detail-settings {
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
