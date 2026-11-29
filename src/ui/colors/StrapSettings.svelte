<script lang="ts">
  /**
   * Réglages du bracelet, dans l'ordre des panneaux de pièce (documentation/design-system.md) :
   * d'abord ses teintes en lignes — couleur ou métal, surpiqûres, teinte de la boucle — puis
   * son dessin : structure, longueur, effilé et type de boucle.
   */
  import type { StrapConfig, WatchConfig } from '../../core/config/types';
  import {
    STRAP_STYLES,
    BUCKLE_FINISHES,
    type StrapType,
    type StrapLength,
  } from '../../core/config/strap';
  import { targetColor } from '../../core/config/colors';
  import { METAL_SHADE_COLORS, type MetalShade } from '../../core/config/metals';
  import { STRAP_LABELS } from './strap-settings';
  import { i18n, t } from '../i18n.svelte';
  import RangeField from '../kit/RangeField.svelte';
  import ChoiceGroup from '../kit/ChoiceGroup.svelte';
  import ChoiceRow from '../kit/ChoiceRow.svelte';
  import SettingGroup from '../kit/SettingGroup.svelte';
  import TintRow from './TintRow.svelte';

  /** Bracelet métal : les teintes du nuancier qu'un bracelet porte (pas d'acier bleui). */
  const STRAP_METALS: readonly MetalShade[] = ['steel', 'gold-yellow', 'gold-rose', 'black'];
  /** Surpiqûres d'un cuir neuf : un fil sable, que l'on peut ensuite teinter. */
  const STITCH = '#C8B08A';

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
  function patch(update: Partial<StrapConfig>) {
    onchange({ ...value, ...update });
  }
  const buckleSwatch = (finish: (typeof BUCKLE_FINISHES)[number]) =>
    finish === 'case'
      ? targetColor(config, 'lugs')
      : METAL_SHADE_COLORS[finish === 'black' ? 'black' : finish];
</script>

<div class="strap-settings">
  <SettingGroup>
    {#if metal}
      <ChoiceRow
        label={m.metal}
        value={value.color}
        options={STRAP_METALS.map((shade) => ({
          value: METAL_SHADE_COLORS[shade],
          label: t().settings.metals[shade],
          swatch: METAL_SHADE_COLORS[shade],
        }))}
        metal
        onchange={(color) => patch({ color: color as `#${string}` })}
      />
    {:else}
      <TintRow
        label={m.color}
        value={value.color}
        {presets}
        onchange={(color) => patch({ color })}
      />
    {/if}
    {#if value.type === 'leather'}
      <ChoiceRow
        label={m.stitching}
        value={value.stitching ? 'on' : 'off'}
        options={[
          { value: 'off', label: m.none },
          { value: 'on', label: m.stitched },
        ]}
        onchange={(mode) => patch({ stitching: mode === 'on' ? STITCH : null })}
      />
      {#if value.stitching}
        <TintRow
          label={m.stitchColor}
          value={value.stitching}
          {presets}
          onchange={(stitching) => patch({ stitching })}
        />
      {/if}
    {/if}
    <ChoiceRow
      label={m.finish}
      value={value.buckleFinish ?? 'case'}
      options={BUCKLE_FINISHES.map((finish) => ({
        value: finish,
        label: m.finishes[finish],
        swatch: buckleSwatch(finish),
      }))}
      metal
      onchange={(buckleFinish) => patch({ buckleFinish })}
    />
  </SettingGroup>
  <ChoiceGroup
    label={value.type === 'leather' ? m.style : m.shape}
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
  {#if !metal}<ChoiceGroup
      label={m.buckle}
      value={value.buckle}
      options={[
        { value: 'tang', label: m.tang },
        { value: 'deployant', label: m.deployant },
      ]}
      onchange={(buckle) => patch({ buckle })}
    />{/if}
</div>

<style>
  .strap-settings {
    display: grid;
    gap: 22px;
  }
  .note {
    margin: -10px 0 0;
    color: var(--ink-soft);
    font-size: var(--text-s);
    line-height: 1.5;
  }
</style>
