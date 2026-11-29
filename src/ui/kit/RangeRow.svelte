<script lang="ts">
  /**
   * Ligne de curseur du design system (documentation/design-system.md) : un curseur seul est
   * léger, il s'affiche déplié, sans ligne à ouvrir. Exemple : le fumé.
   */
  import RangeField from './RangeField.svelte';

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

<div class="range-row">
  <RangeField {label} {value} {min} {max} {step} {display} {onchange} />
</div>

<style>
  @layer kit {
    .range-row {
      min-width: 0;
      padding: 14px 0;
      border-bottom: 1px solid color-mix(in srgb, currentColor 16%, transparent);
    }
    .range-row :global(.range-field > span:first-child) {
      font-weight: 600;
    }
  }
</style>
