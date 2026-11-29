<script lang="ts">
  /**
   * Ligne de texte du design system (documentation/design-system.md), toujours dépliée : le
   * libellé, puis le champ de saisie, limité à `maxLength` caractères. Avec `font`, la ligne
   * porte aussi la police du texte : le libellé et les flèches sur la même ligne, le champ,
   * puis les cartes des polices. Exemples : marque et seconde ligne du cadran.
   */
  import type { Snippet } from 'svelte';
  import ChoiceCarousel from './ChoiceCarousel.svelte';

  let {
    label,
    value,
    maxLength,
    empty,
    font,
    onchange,
    oncommit,
  }: {
    label: string;
    value: string;
    maxLength: number;
    /** Indication dans le champ vide (« Aucun texte »). */
    empty: string;
    /** Police du texte, choisie dans un carrousel d'aperçus. */
    font?: {
      label: string;
      value: string;
      options: readonly { value: string; label: string }[];
      previous: string;
      next: string;
      preview: Snippet<[string]>;
      onchange: (font: string) => void;
    };
    onchange: (value: string) => void;
    /** Entrée valide le panneau, comme le champ HEX. */
    oncommit?: () => void;
  } = $props();
</script>

{#snippet field()}
  <label class="text-field">
    <input
      type="text"
      aria-label={label}
      {value}
      placeholder={empty}
      maxlength={maxLength}
      spellcheck="false"
      autocomplete="off"
      oninput={(event) => onchange(event.currentTarget.value)}
      onkeydown={(event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        oncommit?.();
      }}
    />
    <span class="count" aria-hidden="true">{value.length}/{maxLength}</span>
  </label>
{/snippet}

<div class="text-row">
  {#if font}
    <ChoiceCarousel
      heading={label}
      label={font.label}
      value={font.value}
      options={font.options}
      previous={font.previous}
      next={font.next}
      onchange={font.onchange}
      preview={font.preview}
      before={field}
    />
  {:else}
    <span class="label">{label}</span>
    {@render field()}
  {/if}
</div>

<style>
  @layer kit {
    .text-row {
      display: grid;
      gap: 8px;
      min-width: 0;
      padding: 14px 0;
      border-bottom: 1px solid color-mix(in srgb, currentColor 16%, transparent);
    }
    .label {
      font-size: var(--text-m);
      font-weight: 600;
    }
    .text-field {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: var(--control-height);
      padding: 0 10px;
      border: 1px solid color-mix(in srgb, currentColor 28%, transparent);
      border-radius: var(--radius-s);
    }
    input {
      flex: 1;
      min-width: 0;
      padding: 8px 0;
      border: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: 16px;
    }
    input::placeholder {
      color: var(--ink-soft);
    }
    input:focus-visible {
      outline: none;
    }
    .text-field:focus-within {
      outline: 2px solid var(--ink);
      outline-offset: 3px;
    }
    .count {
      font-size: var(--text-s);
      color: var(--ink-soft);
      font-variant-numeric: tabular-nums;
    }
  }
</style>
