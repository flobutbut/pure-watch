<script lang="ts" generics="T extends string">
  /**
   * Ligne de choix du design system (documentation/design-system.md) : une `SettingRow` dont
   * l'éditeur est une `SegmentedControl` (jusqu'à quatre options) ou un `ChoiceGroup` (au-delà).
   * Exemples : matière, brillance, lien « Aspect d'origine / Personnalisé ».
   */
  import ChoiceGroup from './ChoiceGroup.svelte';
  import SegmentedControl from './SegmentedControl.svelte';
  import SettingRow from './SettingRow.svelte';

  let {
    label,
    value,
    options,
    summary,
    onchange,
  }: {
    label: string;
    value: T;
    options: readonly { value: T; label: string }[];
    /** Valeur lue au repos, si elle diffère du libellé de l'option (« Brillant · laqué »). */
    summary?: string;
    onchange: (value: T) => void;
  } = $props();
  const current = $derived(
    summary ?? options.find((option) => option.value === value)?.label ?? value,
  );
</script>

<SettingRow {label} value={current}>
  {#if options.length <= 4}
    <SegmentedControl {label} {value} {options} {onchange} />
  {:else}
    <ChoiceGroup {label} {value} {options} onchange={(next) => onchange(next as T)} />
  {/if}
</SettingRow>
