<script lang="ts">
  /**
   * Ligne de texte du design system (documentation/design-system.md) : le texte au repos
   * (« Aucun texte » s'il est vide) ; ouverte, son champ de saisie, limité à `maxLength`
   * caractères. Exemples : marque et seconde ligne du cadran.
   */
  import SettingRow from './SettingRow.svelte';

  let {
    label,
    value,
    maxLength,
    empty,
    onchange,
    oncommit,
  }: {
    label: string;
    value: string;
    maxLength: number;
    /** Valeur lue au repos quand le texte est vide. */
    empty: string;
    onchange: (value: string) => void;
    /** Entrée valide le panneau, comme le champ HEX. */
    oncommit?: () => void;
  } = $props();
</script>

<SettingRow {label} value={value || empty}>
  <label class="text-field">
    <input
      type="text"
      aria-label={label}
      {value}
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
</SettingRow>

<style>
  @layer kit {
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
