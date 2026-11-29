<script lang="ts">
  /**
   * Ligne de texture du design system (documentation/design-system.md), toujours dépliée : le
   * libellé et les flèches sur la même ligne, le carrousel des textures avec l'aperçu rond de
   * chacune dans la teinte et la brillance courantes, puis la taille et la profondeur du motif
   * choisi.
   */
  import { dialFinish } from '../../core/config/dial-finishes';
  import type { RangeSetting, TextureSetting } from '../../core/config/capabilities';
  import { PART_SETTINGS } from './part-settings';
  import { i18n } from '../i18n.svelte';
  import ChoiceCarousel from '../kit/ChoiceCarousel.svelte';
  import RangeField from '../kit/RangeField.svelte';
  import FinishPreview from './FinishPreview.svelte';
  import { dialTextureName } from './texture-names';

  let {
    label,
    setting,
    rangeLabel,
    onchange,
    onrange,
  }: {
    label: string;
    setting: TextureSetting;
    rangeLabel: (range: RangeSetting) => string;
    onchange: (texture: string) => void;
    onrange: (range: RangeSetting, value: number) => void;
  } = $props();
  const options = $derived(
    setting.options.map((value) => ({ value, label: dialTextureName(value, i18n.locale) })),
  );
  const m = $derived(PART_SETTINGS[i18n.locale]);
</script>

<div class="texture-row">
  <ChoiceCarousel
    value={setting.value}
    {label}
    heading={label}
    previous={m.previous}
    next={m.next}
    {options}
    {onchange}
  >
    {#snippet preview(texture: string)}
      <FinishPreview
        finish={dialFinish({ ...setting.preview, texture })}
        color={setting.preview.color}
        material={setting.preview.material}
      />
    {/snippet}
  </ChoiceCarousel>
  {#each setting.ranges as range (range.id)}
    <RangeField
      label={rangeLabel(range)}
      value={range.value}
      min={range.min}
      max={range.max}
      compact
      onchange={(value) => onrange(range, value)}
    />
  {/each}
</div>

<style>
  .texture-row {
    display: grid;
    gap: 14px;
    min-width: 0;
    padding: 14px 0;
    border-bottom: 1px solid color-mix(in srgb, currentColor 16%, transparent);
  }
</style>
