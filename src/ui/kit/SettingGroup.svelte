<script lang="ts">
  /**
   * Groupe de `SettingRow` (documentation/design-system.md) : une seule ligne ouverte à la
   * fois, pour qu'un éditeur ouvert ne repousse pas les autres réglages loin sous la montre.
   */
  import type { Snippet } from 'svelte';
  import { provideSettingGroup } from './SettingRow.svelte';

  let { label, children }: { label?: string; children: Snippet } = $props();
  provideSettingGroup();
</script>

<div class="setting-group" role="group" aria-label={label}>
  {@render children()}
</div>

<style>
  @layer kit {
    .setting-group {
      display: grid;
      min-width: 0;
      border-top: 1px solid color-mix(in srgb, currentColor 16%, transparent);
    }
  }
</style>
