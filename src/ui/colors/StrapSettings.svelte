<script lang="ts">
  import type { StrapConfig, WatchConfig } from '../../core/config/types';
  import {
    STRAP_STYLES,
    BUCKLE_FINISHES,
    type StrapType,
    type StrapLength,
  } from '../../core/config/strap';
  import { STRAP_LABELS } from './strap-settings';
  import { i18n, t } from '../i18n.svelte';
  import { METAL_SHADE_COLORS, type MetalShade } from '../../core/config/metals';

  /** Bracelet métal : les teintes du nuancier qu'un bracelet porte (pas d'acier bleui). */
  const STRAP_METALS: readonly MetalShade[] = ['steel', 'gold-yellow', 'gold-rose', 'black'];
  import RangeField from '../kit/RangeField.svelte';
  import ChoiceGroup from '../kit/ChoiceGroup.svelte';
  import SegmentedControl from '../kit/SegmentedControl.svelte';
  import ColorField from './ColorField.svelte';
  let {
    value,
    config,
    presets,
    onchange,
  }: {
    value: StrapConfig;
    config: WatchConfig;
    presets: { name: string; color: string }[];
    onchange: (value: StrapConfig) => void;
  } = $props();
  const m = $derived(STRAP_LABELS[i18n.locale]);
  const metal = $derived(value.type === 'metal');
  const custom = $derived(value.buckleFinish !== 'case');
  function patch(update: Partial<StrapConfig>) {
    onchange({ ...value, ...update });
  }
</script>

<div class="strap-settings">
  <ChoiceGroup
    label={m.shape}
    value={value.material}
    options={STRAP_STYLES[value.type as StrapType].map((style) => ({
      value: style,
      label: m.styles[style]!,
    }))}
    onchange={(material) => patch({ material })}
  />
  <ChoiceGroup
    label={m.length}
    value={value.length ?? 'standard'}
    options={Object.entries(m.sizes).map(([value, label]) => ({ value, label }))}
    onchange={(length) => patch({ length: length as StrapLength })}
  />
  <RangeField
    label={m.taper}
    value={value.taperMm ?? 4}
    min={0}
    max={Math.min(6, config.case.lugWidthMm - 8)}
    step={1}
    display={`${value.taperMm ?? 4} mm`}
    compact
    onchange={(taperMm) => patch({ taperMm })}
  />
  <p class="note">{m.width} · {config.case.lugWidthMm} mm</p>
  {#if metal}
    <ChoiceGroup
      label={m.metal}
      value={value.color}
      options={STRAP_METALS.map((shade) => ({
        value: METAL_SHADE_COLORS[shade],
        label: t().settings.metals[shade],
      }))}
      onchange={(color) => patch({ color: color as `#${string}` })}
    />
  {:else}
    <ColorField
      label={m.color}
      value={value.color}
      {presets}
      onchange={(color) => patch({ color: color as `#${string}` })}
    />
  {/if}
  {#if value.type === 'leather'}
    <div>
      <p class="section-label">{m.stitching}</p>
      <SegmentedControl
        label={m.stitching}
        value={value.stitching ? 'on' : 'off'}
        options={[
          { value: 'off', label: m.none },
          { value: 'on', label: m.stitched },
        ]}
        onchange={(mode) => patch({ stitching: mode === 'on' ? '#C8B08A' : null })}
      />
    </div>
    {#if value.stitching}<ColorField
        label={m.stitchColor}
        value={value.stitching}
        {presets}
        onchange={(stitching) => patch({ stitching: stitching as `#${string}` })}
      />{/if}
  {/if}
  {#if !metal}<ChoiceGroup
      label={m.buckle}
      value={value.buckle}
      options={[
        { value: 'tang', label: m.tang },
        { value: 'deployant', label: m.deployant },
      ]}
      onchange={(buckle) => patch({ buckle })}
    />{/if}
  <div class="buckle">
    <p class="section-label">{m.finish}</p>
    <SegmentedControl
      label={m.finish}
      value={custom ? 'custom' : 'case'}
      options={[
        { value: 'case', label: m.case },
        { value: 'custom', label: m.custom },
      ]}
      onchange={(mode) => patch({ buckleFinish: mode === 'case' ? 'case' : 'steel' })}
    />
  </div>
  {#if custom}<ChoiceGroup
      label={m.finish}
      value={value.buckleFinish ?? 'steel'}
      options={BUCKLE_FINISHES.filter((finish) => finish !== 'case').map((finish) => ({
        value: finish,
        label: m.finishes[finish],
      }))}
      onchange={(buckleFinish) =>
        patch({ buckleFinish: buckleFinish as StrapConfig['buckleFinish'] })}
    />{/if}
</div>

<style>
  .strap-settings {
    display: grid;
    gap: 22px;
  }
  .note {
    color: var(--ink-soft);
  }
  .note {
    margin: -10px 0 0;
    font-size: var(--text-s);
    line-height: 1.5;
  }
  .buckle {
    border-top: 1px solid var(--control-line);
    padding-top: 20px;
  }
</style>
