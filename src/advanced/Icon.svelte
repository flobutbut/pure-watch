<script lang="ts">
  /** Pictogrammes en trait du mode avancé (14 px, trait 1,4). */
  import type { NodeIcon } from './tree';

  type Name =
    NodeIcon | 'chevron' | 'undo' | 'redo' | 'pointer' | 'back' | 'ok' | 'warn' | 'no' | 'swap';
  let { name }: { name: Name } = $props();
</script>

<svg viewBox="0 0 16 16" fill="none" aria-hidden="true" class="icon icon-{name}">
  {#if name === 'watch'}
    <path d="M8 1.8 13.5 5v6L8 14.2 2.5 11V5zM2.5 5 8 8.2 13.5 5M8 8.2v6" />
  {:else if name === 'circle'}
    <circle cx="8" cy="8" r="5.2" />
  {:else if name === 'arc'}
    <path d="M2.5 12.5a5.5 5.5 0 0 1 11 0" /><path d="M2.5 12.5h2M11.5 12.5h2" />
  {:else if name === 'square'}
    <rect x="3" y="4" width="10" height="8" rx="0.5" />
  {:else if name === 'hand'}
    <path d="M2 8h12M2 5.5v5M14 5.5v5" />
  {:else if name === 'movement'}
    <circle cx="8" cy="8" r="5.6" /><circle cx="8" cy="8" r="1.6" />
    <path d="M8 2.4v4M8 9.6v4M2.4 8h4M9.6 8h4" />
  {:else if name === 'chevron'}
    <path d="m4.5 6.2 3.5 3.6 3.5-3.6" />
  {:else if name === 'swap'}
    <path d="M3 5.5h9.5L10 3M13 10.5H3.5L6 13" />
  {:else if name === 'undo'}
    <path d="M6 4 3 7l3 3M3 7h6.5a3.5 3.5 0 0 1 0 7H8" />
  {:else if name === 'redo'}
    <path d="m10 4 3 3-3 3M13 7H6.5a3.5 3.5 0 0 0 0 7H8" />
  {:else if name === 'pointer'}
    <path d="M4 2.5v10.2l2.8-2.6 1.9 4 1.8-.8-1.9-4h3.8z" fill="currentColor" stroke="none" />
  {:else if name === 'back'}
    <path d="M9.5 3.5 5 8l4.5 4.5" />
  {:else if name === 'ok'}
    <circle cx="8" cy="8" r="5.6" /><path d="m5.4 8.2 1.8 1.8 3.4-3.6" />
  {:else if name === 'warn'}
    <path d="M8 2.4 14 13H2zM8 6.5v3M8 11.2v.01" />
  {:else if name === 'no'}
    <path d="M8 2.4 14 13H2zM8 6.5v3M8 11.2v.01" />
  {/if}
</svg>

<style>
  .icon {
    width: 14px;
    height: 14px;
    flex: none;
    stroke: currentColor;
    stroke-width: 1.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .icon-chevron {
    width: 12px;
    height: 12px;
  }
</style>
