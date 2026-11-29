<script lang="ts" module>
  /** Au-delà, une commande segmentée ne tient plus sur une ligne du panneau. */
  const SEGMENTED_OPTIONS = 4;
  const SEGMENTED_CHARACTERS = 34;
  /** Un nuancier tient déplié tant qu'il reste sur une ou deux rangées de pastilles. */
  const SWATCH_OPTIONS = 8;

  /**
   * Un choix court s'affiche déplié ; seul un long choix se replie. La règle vit ici, pas dans
   * les panneaux : documentation/design-system.md, « Replier ou déplier ».
   */
  export function unfoldedChoice(options: readonly { label: string; swatch?: string }[]): boolean {
    if (options.some((option) => option.swatch)) return options.length <= SWATCH_OPTIONS;
    return (
      options.length <= SEGMENTED_OPTIONS &&
      options.reduce((length, option) => length + option.label.length, 0) <= SEGMENTED_CHARACTERS
    );
  }
</script>

<script lang="ts" generics="T extends string">
  /**
   * Ligne de choix du design system (documentation/design-system.md) :
   * - choix court (jusqu'à quatre options brèves) : déplié, en `SegmentedControl` ;
   * - nuancier (options à pastille, jusqu'à huit) : déplié, en rangée de pastilles, le nom de
   *   la teinte choisie à côté du libellé ;
   * - au-delà : une `SettingRow` repliable, dont l'éditeur est un `ChoiceGroup` ou une rangée
   *   de boutons à pastille.
   * Exemples : matière, brillance, teinte du métal.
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
    linked = false,
    onchange,
  }: {
    label: string;
    value: T;
    options: readonly { value: T; label: string; swatch?: string }[];
    /** Valeur lue, si elle diffère du libellé de l'option (« Brillant · laqué »). */
    summary?: string;
    /** Pastilles à reflet métallique. */
    metal?: boolean;
    /** Commande la ligne suivante : pas de séparateur (`SettingRow`). */
    linked?: boolean;
    onchange: (value: T) => void;
  } = $props();
  const chosen = $derived(options.find((option) => option.value === value));
  const swatches = $derived(options.some((option) => option.swatch));
  const unfolded = $derived(unfoldedChoice(options));
  const shown = $derived(summary ?? chosen?.label ?? value);
</script>

{#if unfolded && swatches}
  <SettingRow {label} value={shown} fold={false} {linked}>
    <div class="swatches">
      {#each options as option (option.value)}
        <button
          type="button"
          class={['swatch', { metal, selected: value === option.value }]}
          aria-label={option.label}
          aria-pressed={value === option.value}
          title={option.label}
          style:--swatch={option.swatch}
          onclick={() => onchange(option.value)}
        ></button>
      {/each}
    </div>
  </SettingRow>
{:else if unfolded}
  <SettingRow {label} value={summary} fold={false} {linked}>
    <SegmentedControl {label} {value} {options} {onchange} />
  </SettingRow>
{:else}
  <SettingRow {label} value={shown} swatch={chosen?.swatch} {metal} {linked}>
    {#if swatches}
      <div class="choices" role="group" aria-label={label}>
        {#each options as option (option.value)}
          <Button aria-pressed={value === option.value} onclick={() => onchange(option.value)}>
            <span class={['dot', { metal }]} style:--swatch={option.swatch}></span>{option.label}
          </Button>
        {/each}
      </div>
    {:else}
      <ChoiceGroup {label} {value} {options} onchange={(next) => onchange(next as T)} />
    {/if}
  </SettingRow>
{/if}

<style>
  @layer kit {
    .choices {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
    }
    .swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      margin-left: -5px;
    }
    .swatch {
      position: relative;
      width: 36px;
      height: 36px;
      padding: 0;
      border: 5px solid transparent;
      border-radius: 50%;
      background: var(--swatch);
      background-clip: padding-box;
      cursor: pointer;
    }
    .swatch.metal {
      background:
        linear-gradient(135deg, #fff9, transparent 45%, #0004) padding-box,
        var(--swatch) padding-box;
    }
    .swatch::after {
      content: '';
      position: absolute;
      inset: -1px;
      border-radius: 50%;
      border: 1px solid #8884;
    }
    .swatch.selected::after {
      inset: -3px;
      border-color: var(--ink);
    }
    .swatch:focus-visible {
      outline: 2px solid var(--ink);
      outline-offset: 2px;
    }
  }
</style>
