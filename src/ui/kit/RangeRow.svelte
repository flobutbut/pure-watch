<script lang="ts">
  /**
   * Ligne de curseur du design system (documentation/design-system.md) : une `SettingRow` qui
   * affiche la valeur au repos et ouvre son `RangeField`. Exemple : le fumé.
   */
  import RangeField from './RangeField.svelte';
  import SettingRow from './SettingRow.svelte';

  let {
    label,
    value,
    min,
    max,
    step = 0.01,
    display = `${Math.round(value * 100)} %`,
    onchange,
  }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    display?: string;
    onchange: (value: number) => void;
  } = $props();
</script>

<SettingRow {label} value={display}>
  <RangeField {label} {value} {min} {max} {step} {display} compact {onchange} />
</SettingRow>
