<script lang="ts">
  /**
   * Panneau générique d'une pièce (documentation/design-system.md, « Panneau de pièce ») :
   * il lit les capacités de la pièce (`partCapabilities`) et affiche une ligne par réglage,
   * dans l'ordre canonique des sections. Rien n'y est propre à une pièce : une pièce s'ajoute
   * dans `src/core/config/capabilities.ts`, pas ici.
   *
   * - `lead` : le choix de la ligne de grille (carrousel), en tête du panneau ;
   * - les lignes, rangées par section dans un seul `SettingGroup` : une seule ouverte à la fois ;
   * - `design` : le dessin et les dimensions propres à la pièce, en dernier.
   */
  import type { Snippet } from 'svelte';
  import {
    SECTION_ORDER,
    TINT_SOURCES,
    partCapabilities,
    setChoice,
    setFont,
    setPlacement,
    setRange,
    setText,
    setTint,
    type CapablePart,
    type ChoiceSetting,
    type RangeSetting,
    type Setting,
    type SettingSection,
    type TintSetting,
    type TintSource,
  } from '../../core/config/capabilities';
  import type { WatchConfig } from '../../core/config/types';
  import { i18n, t } from '../i18n.svelte';
  import MarkerPreview from './MarkerPreview.svelte';
  import { PART_SETTINGS } from './part-settings';
  import { dialFontOptions } from './texture-names';
  import ChoiceRow from '../kit/ChoiceRow.svelte';
  import RangeRow from '../kit/RangeRow.svelte';
  import SettingGroup from '../kit/SettingGroup.svelte';
  import SettingRow from '../kit/SettingRow.svelte';
  import { CUSTOM } from './ColorField.svelte';
  import TextRow from '../kit/TextRow.svelte';
  import TextureRow from './TextureRow.svelte';
  import TintRow from './TintRow.svelte';

  let {
    part,
    config,
    presets,
    onchange,
    oncommit,
    lead,
    design,
  }: {
    part: CapablePart;
    config: WatchConfig;
    presets: { name: string; color: string }[];
    onchange: (config: WatchConfig) => void;
    oncommit?: () => void;
    lead?: Snippet;
    design?: Snippet;
  } = $props();

  const capabilities = $derived(partCapabilities(part, config));
  const sections = $derived(
    SECTION_ORDER.map((section) => ({
      section,
      settings: capabilities.settings.filter((setting) => setting.section === section),
    })).filter((group) => group.settings.length),
  );
  /** Sur l'uni, le niveau brillant est le laqué : la ligne le dit. */
  const plain = $derived(
    capabilities.settings.some(
      (setting) => setting.kind === 'texture' && setting.value === 'plain',
    ),
  );
  const isSource = (value: string): value is TintSource =>
    (TINT_SOURCES as readonly string[]).includes(value);
  const m = $derived(t().settings);
  const heading = (section: SettingSection) => m.sections[section];
  /**
   * La matière commande la teinte qui la suit (Métal / Laque, puis le nuancier ou la couleur
   * de la laque) : la dernière ligne de matière n'est pas séparée de la première teinte.
   */
  const linked = (setting: Setting) => {
    const i = sections.findIndex((group) => group.section === 'material');
    return (
      i >= 0 && sections[i]!.settings.at(-1) === setting && sections[i + 1]?.section === 'tint'
    );
  };

  function chooseSource(setting: TintSetting, source: string) {
    // Passer en teinte libre retrouve la teinte mémorisée, sinon part de la teinte rendue :
    // la montre ne change pas d'un coup.
    onchange(
      setTint(
        part,
        config,
        setting.id,
        source === CUSTOM ? (setting.memory ?? setting.resolved) : (source as TintSource),
      ),
    );
  }
  function options(setting: ChoiceSetting) {
    const labels: Record<string, string> = m[setting.vocabulary];
    return setting.options.map((value) => ({
      value,
      label: labels[value] ?? value,
      swatch: setting.swatches?.[value],
    }));
  }
  const copyLabels = $derived({ dial: t().colors.dialColor });
  const rangeLabel = (range: RangeSetting, texture?: string) =>
    range.id === 'size'
      ? texture === 'grained'
        ? m.rows.grainSize
        : m.rows.size
      : m.rows[range.id];
</script>

{#snippet fontPreview(font: string)}<MarkerPreview kind="font" value={font} sample="Aa" />{/snippet}

{#snippet row(setting: Setting)}
  {#if setting.kind === 'tint' && setting.fixed}
    <SettingRow label={m.rows[setting.id]} value={m.ownTint} swatch={setting.resolved} />
  {:else if setting.kind === 'tint'}
    <TintRow
      label={m.rows[setting.id]}
      value={setting.resolved}
      source={isSource(setting.value) ? setting.value : CUSTOM}
      sources={setting.sources.map((source) => ({ value: source, label: m.sources[source] }))}
      onsource={(source) => chooseSource(setting, source)}
      placement={setting.placement && {
        label: m.placement,
        value: setting.placement.value,
        options: setting.placement.options.map((value) => ({
          value,
          label: m.placements[value],
        })),
        onchange: (value) => onchange(setPlacement(part, config, setting.id, value)),
      }}
      {presets}
      matches={(setting.copies ?? []).map((copy) => ({
        label: copyLabels[copy.from],
        color: copy.color,
      }))}
      metal={setting.metal}
      onchange={(hex) => onchange(setTint(part, config, setting.id, hex))}
      {oncommit}
    />
  {:else if setting.kind === 'choice'}
    <ChoiceRow
      label={m.rows[setting.id]}
      value={setting.value}
      options={options(setting)}
      metal={setting.metal}
      linked={linked(setting)}
      summary={setting.id === 'gloss' && plain && setting.value === 'gloss'
        ? m.lacquered
        : undefined}
      onchange={(value) => onchange(setChoice(part, config, setting.id, value))}
    />
  {:else if setting.kind === 'text'}
    <TextRow
      label={m.rows[setting.id]}
      value={setting.value}
      maxLength={setting.maxLength}
      empty={m.noText}
      font={{
        label: m.fontOf(m.rows[setting.id]),
        value: setting.font,
        options: dialFontOptions(i18n.locale),
        previous: PART_SETTINGS[i18n.locale].previous,
        next: PART_SETTINGS[i18n.locale].next,
        preview: fontPreview,
        onchange: (font) => onchange(setFont(part, config, setting.id, font)),
      }}
      onchange={(value) => onchange(setText(part, config, setting.id, value))}
      {oncommit}
    />
  {:else if setting.kind === 'range'}
    <RangeRow
      label={rangeLabel(setting)}
      value={setting.value}
      min={setting.min}
      max={setting.max}
      onchange={(value) => onchange(setRange(part, config, setting.id, value))}
    />
  {:else}
    <TextureRow
      label={m.rows.texture}
      {setting}
      rangeLabel={(range) => rangeLabel(range, setting.value)}
      onchange={(texture) => onchange(setChoice(part, config, 'texture', texture))}
      onrange={(range, value) => onchange(setRange(part, config, range.id, value))}
    />
  {/if}
{/snippet}

<div class="part-settings">
  {#if lead}{@render lead()}{/if}
  <!-- One group for the whole panel: opening any row closes the one open before. -->
  <SettingGroup>
    {#each sections as group (group.section)}
      <section class="section" aria-label={heading(group.section)}>
        {#each group.settings as setting (setting.id)}{@render row(setting)}{/each}
      </section>
    {/each}
  </SettingGroup>
  {#if design}{@render design()}{/if}
</div>

<style>
  .part-settings {
    display: grid;
    gap: 22px;
    min-width: 0;
    margin-bottom: 20px;
  }
  .section {
    display: grid;
    min-width: 0;
  }
</style>
