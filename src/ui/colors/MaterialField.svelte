<script lang="ts">
  /**
   * Réglage de matière (pattern « Matière » du design system), en lignes, toujours dans cet
   * ordre : suivre un autre élément ou personnaliser ; la matière (encre, métal,
   * luminescent) ; son effet ; sa teinte. L'encre est une ligne de teinte du panneau (`ink`).
   */
  import type { Snippet } from 'svelte';
  import {
    MATERIAL_EFFECTS,
    MATERIAL_KINDS,
    METAL_TINTS,
    materialEffect,
    metalTint,
    type MaterialKind,
    type MaterialSettings,
    type ResolvedMaterial,
  } from '../../core/config/material';
  import { LUME_PIGMENTS } from '../../core/config/lume';
  import Button from '../kit/Button.svelte';
  import ChoiceRow from '../kit/ChoiceRow.svelte';
  import SettingGroup from '../kit/SettingGroup.svelte';
  import { t } from '../i18n.svelte';

  let {
    label,
    value,
    resolved,
    follow,
    ink,
    night = false,
    onnight,
    onchange,
  }: {
    label: string;
    value: MaterialSettings;
    /** La matière affichée sur la montre, pour les pastilles. */
    resolved: ResolvedMaterial;
    /** Libellé du mode « suivre un autre élément », s'il existe. */
    follow?: string;
    /** Réglage de couleur de l'encre (ColorField du panneau). */
    ink?: Snippet;
    night?: boolean;
    onnight?: () => void;
    onchange: (value: MaterialSettings) => void;
  } = $props();

  const FOLLOW = 'follow',
    CUSTOM = 'custom';
  const kind = $derived<MaterialKind>(value.kind ?? 'ink');
  const effects = $derived<readonly string[]>(MATERIAL_EFFECTS[kind]);
  const effect = $derived(materialEffect(kind, value.effect));
  /** Une matière choisie repart de ses valeurs par défaut, sauf la teinte de métal. */
  function chooseKind(next: string) {
    const settings: MaterialSettings = { kind: next as MaterialKind };
    if (next === 'metal' && value.metal) settings.metal = value.metal;
    if (next === 'lume' && value.lume) settings.lume = value.lume;
    onchange(settings);
  }
</script>

<section class="material-field" aria-label={label}>
  <p class="section-label">{label}</p>
  <SettingGroup>
    {#if follow}
      <ChoiceRow
        {label}
        value={value.follow ? FOLLOW : CUSTOM}
        options={[
          { value: FOLLOW, label: follow },
          { value: CUSTOM, label: t().material.custom },
        ]}
        onchange={(mode) => onchange(mode === FOLLOW ? { follow: 'indices' } : {})}
      />
    {/if}
    {#if !value.follow}
      <ChoiceRow
        label={t().material.kind}
        value={kind}
        options={MATERIAL_KINDS.map((id) => ({ value: id, label: t().material.kinds[id]! }))}
        onchange={chooseKind}
      />
      {#if effects.length}
        <ChoiceRow
          label={t().material.effect}
          value={effect ?? effects[0]!}
          options={effects.map((id) => ({ value: id, label: t().material.effects[id]! }))}
          onchange={(id) => onchange({ ...value, kind, effect: id as MaterialSettings['effect'] })}
        />
      {/if}
      {#if kind === 'metal'}
        <ChoiceRow
          label={t().material.metal}
          value={metalTint(value.metal)!.id}
          options={METAL_TINTS.map((tint) => ({
            value: tint.id,
            label: t().settings.metals[tint.id],
            swatch: tint.color,
          }))}
          metal
          onchange={(metal) => onchange({ ...value, kind, metal })}
        />
      {:else if kind === 'lume'}
        <ChoiceRow
          label={t().material.pigment}
          value={resolved.kind === 'lume' ? resolved.pigment : LUME_PIGMENTS[0]!.id}
          options={LUME_PIGMENTS.map((pigment) => ({
            value: pigment.id,
            label: pigment.name,
            swatch: pigment.day,
          }))}
          onchange={(lume) => onchange({ ...value, kind, lume })}
        />
      {:else if ink}
        {@render ink()}
      {/if}
    {/if}
  </SettingGroup>
  {#if !value.follow && kind === 'lume' && onnight}
    <Button class="night" aria-pressed={night} onclick={onnight}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19.6 15.4A8 8 0 0 1 8.6 4.4a8 8 0 1 0 11 11Z" />
      </svg>
      {t().lume.preview}
    </Button>
  {/if}
</section>

<style>
  .material-field {
    display: grid;
    gap: 12px;
    margin: 0 0 22px;
  }
  .material-field > .section-label {
    margin: 0;
  }
  .material-field :global(.night) {
    width: 100%;
  }
  svg {
    width: 17px;
    height: 17px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
  }
</style>
