<script lang="ts">
  /**
   * Encart en bas à gauche du canvas : l'autre vue, en petit. La poignée en haut à droite
   * l'agrandit (proportions gardées), le bouton intervertit les deux vues.
   */
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props {
    label: string;
    /** Largeur en px, gardée d'une vue à l'autre. */
    width: number;
    onresize: (width: number) => void;
    onswap: () => void;
    swapLabel: string;
    ready?: boolean;
    children: Snippet;
  }
  let { label, width, onresize, onswap, swapLabel, ready = true, children }: Props = $props();

  const MIN = 160;
  let box: HTMLDivElement;
  let resizing: { x: number; y: number; width: number; max: number } | null = null;

  function grab(event: PointerEvent) {
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    const parent = box.parentElement!;
    // Jamais plus des deux tiers du canvas, dans un sens comme dans l'autre.
    const max = Math.max(
      MIN,
      Math.min(parent.clientWidth * 0.66, parent.clientHeight * 0.66 * (4 / 3)),
    );
    resizing = { x: event.clientX, y: event.clientY, width, max };
  }
  function drag(event: PointerEvent) {
    if (!resizing) return;
    // Ancré en bas à gauche : vers la droite ou vers le haut, il grandit.
    const delta = Math.max(event.clientX - resizing.x, ((resizing.y - event.clientY) * 4) / 3);
    onresize(Math.round(Math.min(resizing.max, Math.max(MIN, resizing.width + delta))));
  }
  function drop() {
    resizing = null;
  }
</script>

<div
  bind:this={box}
  class="inset"
  class:ready
  style:width="{width}px"
  style:height="{(width * 3) / 4}px"
  data-testid="inset"
>
  {@render children()}
  <span class="label">{label}</span>
  <button class="swap" onclick={onswap} aria-label={swapLabel} title={swapLabel}>
    <Icon name="swap" />
  </button>
  <span
    class="grip"
    role="separator"
    aria-orientation="horizontal"
    aria-label="Agrandir l'encart"
    title="Agrandir l'encart"
    onpointerdown={grab}
    onpointermove={drag}
    onpointerup={drop}
    onpointercancel={drop}
  ></span>
</div>

<style>
  .inset {
    position: absolute;
    left: 16px;
    bottom: 16px;
    border-radius: 8px;
    background: var(--bg);
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.06),
      0 4px 16px rgb(0 0 0 / 0.06);
    overflow: hidden;
    opacity: 0;
    transition: opacity 240ms var(--ease-out);
  }
  .inset.ready {
    opacity: 1;
  }
  .label {
    position: absolute;
    top: 6px;
    left: 8px;
    font-size: 10px;
    color: var(--muted);
    pointer-events: none;
  }
  .swap {
    position: absolute;
    top: 4px;
    right: 18px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--muted);
    cursor: pointer;
  }
  .swap:hover {
    color: var(--text);
    background: rgb(0 0 0 / 0.05);
  }
  .grip {
    position: absolute;
    top: 0;
    right: 0;
    width: 14px;
    height: 14px;
    cursor: nesw-resize;
    touch-action: none;
  }
  .grip::after {
    content: '';
    position: absolute;
    top: 4px;
    right: 4px;
    width: 6px;
    height: 6px;
    border-top: 1.4px solid var(--muted);
    border-right: 1.4px solid var(--muted);
    border-top-right-radius: 2px;
  }
</style>
