<script lang="ts">
  import type { WatchConfig } from '../../core/config/types';
  import type { WatchDetails } from '../../core/config/details';
  import type { RowDef } from '../../core/catalog/types';
  import { SCALE_LABELS } from './scale-labels';
  import { i18n } from '../i18n.svelte';
  import ChoiceCarousel from '../kit/ChoiceCarousel.svelte';
  import DetailSettings from './DetailSettings.svelte';
  import ScalePreview from './ScalePreview.svelte';
  let {
    target,
    config,
    settingsRows,
    presets,
    oncommit,
    onchange,
  }: {
    target: 'chapterRing' | 'rehautScale';
    config: WatchConfig;
    settingsRows: RowDef[];
    presets: { name: string; color: string }[];
    oncommit: () => void;
    onchange: (style: string, details: WatchDetails) => void;
  } = $props();
  const m = $derived(SCALE_LABELS[i18n.locale]);
  const rehaut = $derived(target === 'rehautScale');
  const row = $derived(
    settingsRows.find((row) => row.id === (rehaut ? 'rehaut-scale' : 'chapter-ring'))!,
  );
  const style = $derived(rehaut ? config.rehaut.scale : config.dial.chapterRing);
  const details = $derived(config.details ?? {});
</script>

<div class="scale-settings">
  <ChoiceCarousel
    value={style}
    label={m.style}
    heading={m.style}
    previous={m.previous}
    next={m.next}
    options={row.variants.map((variant) => ({
      value: String(variant.value),
      label: variant.i18n.name,
    }))}
    onchange={(style) => onchange(style, details)}
  >
    {#snippet preview(value: string)}<ScalePreview {value} {rehaut} />{/snippet}
  </ChoiceCarousel>
  {#if style === 'none'}<p class="hint">{m.hidden}</p>{/if}
  {#if rehaut}
    <DetailSettings
      target="rehaut"
      {config}
      {presets}
      {oncommit}
      value={details}
      onchange={(details) => onchange(style, details)}
    />
  {/if}
</div>

<style>
  .scale-settings {
    display: grid;
    gap: 18px;
    margin-bottom: 20px;
    min-width: 0;
  }
  .hint {
    margin: 0;
    color: var(--ink-soft);
    font-size: var(--text-s);
    line-height: 1.5;
  }
</style>
