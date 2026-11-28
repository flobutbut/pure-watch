<script lang="ts" generics="P extends string">
  /**
   * Ligne de teinte du design system (documentation/design-system.md) : la forme d'une
   * couleur dans un panneau.
   * - Au repos : libellé, pastille de la teinte rendue, et sa source ou son nom (« Encre du
   *   cadran », « Rouge carmin »).
   * - Ouverte : les repères qui portent la zone (accent), puis `ColorField` en forme compacte :
   *   les sources une seule fois, les teintes proposées, et « Personnaliser » pour le reste.
   */
  import { tint } from '../../core/color/names';
  import type { HexColor } from '../../core/config/types';
  import { i18n, t } from '../i18n.svelte';
  import SegmentedControl from '../kit/SegmentedControl.svelte';
  import SettingRow from '../kit/SettingRow.svelte';
  import ColorField, { CUSTOM } from './ColorField.svelte';

  type Option<T extends string> = { value: T; label: string };
  let {
    label,
    value,
    source = CUSTOM,
    sources = [],
    onsource,
    placement,
    presets,
    matches = [],
    metal = false,
    onchange,
    oncommit,
  }: {
    label: string;
    /** Teinte rendue, quelle que soit sa source. */
    value: string;
    /** Source suivie, ou `CUSTOM` pour une teinte libre. */
    source?: string;
    /** Teintes que la zone peut suivre ; la teinte libre s'ajoute toujours après. */
    sources?: readonly Option<string>[];
    onsource?: (source: string) => void;
    /** Repères qui portent la zone ; « aucun » (`none`) masque la teinte. */
    placement?: {
      label: string;
      value: P;
      options: readonly Option<P>[];
      onchange: (value: P) => void;
    };
    presets: { name: string; color: string }[];
    /** Teintes d'autres pièces à copier d'un geste en teinte libre. */
    matches?: readonly { label: string; color: string }[];
    /** La teinte suivie est un métal : la pastille prend un reflet. */
    metal?: boolean;
    onchange: (value: HexColor) => void;
    oncommit?: () => void;
  } = $props();

  const hidden = $derived(placement?.value === 'none');
  const where = $derived(placement?.options.find((option) => option.value === placement.value));
  const named = $derived(
    source === CUSTOM
      ? tint(value, i18n.locale).name
      : (sources.find((option) => option.value === source)?.label ?? ''),
  );
  const summary = $derived(
    hidden ? (where?.label ?? '') : where ? `${where.label} · ${named}` : named,
  );
  const modes = $derived(
    sources.length ? [...sources, { value: CUSTOM, label: t().colors.custom }] : undefined,
  );
</script>

<SettingRow
  {label}
  value={summary}
  swatch={hidden ? undefined : value}
  metal={metal && source !== CUSTOM}
>
  {#if placement}
    <div>
      <p class="section-label">{placement.label}</p>
      <SegmentedControl
        label={placement.label}
        value={placement.value}
        options={placement.options}
        onchange={placement.onchange}
      />
    </div>
  {/if}
  {#if !hidden}
    <ColorField
      {label}
      {value}
      {presets}
      {modes}
      mode={source}
      onmode={onsource}
      {matches}
      compact
      {onchange}
      {oncommit}
    />
  {/if}
</SettingRow>
