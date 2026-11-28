<script lang="ts" generics="T extends string">
  /**
   * Ligne de choix du design system (documentation/design-system.md) : une `SettingRow` dont
   * l'éditeur est une `SegmentedControl` (jusqu'à quatre options) ou un `ChoiceGroup` (au-delà).
   * Avec des pastilles (`swatch` sur les options), l'éditeur est une rangée de boutons à
   * pastille, et la valeur au repos porte celle de l'option choisie. Exemples : matière,
   * brillance, surface « Aspect d'origine / Personnalisée », teinte du métal.
   */
  import Button from './Button.svelte';
  import ChoiceGroup from './ChoiceGroup.svelte';
  import SegmentedControl from './SegmentedControl.svelte';
  import SettingRow from './SettingRow.svelte';

  let {
    label,
    value,
    options,
    summary,
    metal = false,
    onchange,
  }: {
    label: string;
    value: T;
    options: readonly { value: T; label: string; swatch?: string }[];
    /** Valeur lue au repos, si elle diffère du libellé de l'option (« Brillant · laqué »). */
    summary?: string;
    /** Pastilles à reflet métallique. */
    metal?: boolean;
    onchange: (value: T) => void;
  } = $props();
  const chosen = $derived(options.find((option) => option.value === value));
  const swatches = $derived(options.some((option) => option.swatch));
</script>

<SettingRow {label} value={summary ?? chosen?.label ?? value} swatch={chosen?.swatch} {metal}>
  {#if swatches}
    <div class="choices" role="group" aria-label={label}>
      {#each options as option (option.value)}
        <Button aria-pressed={value === option.value} onclick={() => onchange(option.value)}>
          <span class={['dot', { metal }]} style:--swatch={option.swatch}></span>{option.label}
        </Button>
      {/each}
    </div>
  {:else if options.length <= 4}
    <SegmentedControl {label} {value} {options} {onchange} />
  {:else}
    <ChoiceGroup {label} {value} {options} onchange={(next) => onchange(next as T)} />
  {/if}
</SettingRow>

<style>
  @layer kit {
    .choices {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
    }
  }
</style>
