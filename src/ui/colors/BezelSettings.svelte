<script lang="ts">
  import {
    BEZEL_SHAPES,
    BEZEL_FINISHES,
    BEZEL_TREATMENTS,
    hasBezelInsert,
    type BezelLayout,
  } from '../../core/config/bezel';
  import type { WatchConfig } from '../../core/config/types';
  import { watchDimensions } from '../../core/geometry/dimensions';
  import { bezelRingWidth } from '../../render3d/parts/independent-bezel';
  import { formatNumber } from '../../core/i18n/locale';
  import { i18n } from '../i18n.svelte';
  import { PART_SETTINGS } from './part-settings';
  import RangeField from '../kit/RangeField.svelte';
  import ChoiceGroup from '../kit/ChoiceGroup.svelte';
  import ChoiceRow from '../kit/ChoiceRow.svelte';
  import SettingGroup from '../kit/SettingGroup.svelte';
  let {
    value,
    config,
    onchange,
  }: { value: BezelLayout; config: WatchConfig; onchange: (value: BezelLayout) => void } = $props();
  const m = $derived(PART_SETTINGS[i18n.locale]);
  const d = $derived(watchDimensions({ ...config, bezel: { ...config.bezel, ...value } }));
  const mm = (n: number) => `${formatNumber(Number(n.toFixed(2)), i18n.locale)} mm`;
</script>

<div class="bezel-settings">
  {#if !hasBezelInsert(config)}
    <ChoiceGroup
      label={m.bezelShape}
      value={value.shape}
      options={BEZEL_SHAPES.map((shape) => ({ value: shape, label: m.shapes[shape] ?? shape }))}
      onchange={(shape) => onchange({ ...value, shape })}
    />
  {:else}<p>{m.circular}</p>{/if}
  <RangeField
    label={m.bezelWidth}
    min={0.7}
    max={1.8}
    value={value.width}
    display={mm(bezelRingWidth({ ...config, bezel: { ...config.bezel, ...value } }, d))}
    hint={m.bezelWidthHint}
    onchange={(width) => onchange({ ...value, width })}
  />
  <RangeField
    label={m.bezelHeight}
    min={1}
    max={1.6}
    value={value.height}
    onchange={(height) => onchange({ ...value, height })}
  />
  {#if !['ceramic', 'carbon'].includes(config.case.material)}
    <!-- Finish (roughness) and treatment (tone) of the bezel, like the case. -->
    <SettingGroup>
      <ChoiceRow
        label={m.bezelFinish}
        value={value.finish}
        options={BEZEL_FINISHES.map((finish) => ({
          value: finish,
          label: m.finishes[finish] ?? finish,
        }))}
        onchange={(finish) => onchange({ ...value, finish })}
      />
      <ChoiceRow
        label={m.bezelTreatment}
        value={value.treatment}
        options={BEZEL_TREATMENTS.map((treatment) => ({
          value: treatment,
          label: m.treatments[treatment] ?? treatment,
        }))}
        onchange={(treatment) => onchange({ ...value, treatment })}
      />
    </SettingGroup>
  {/if}
  <p>{m.fit}</p>
</div>

<style>
  .bezel-settings {
    display: grid;
    gap: 18px;
    margin-bottom: 24px;
  }
  p {
    color: var(--ink-soft);
    font-size: var(--text-s);
  }
  p {
    margin: 0;
    line-height: 1.5;
  }
</style>
