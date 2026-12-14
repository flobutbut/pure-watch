<script lang="ts">
  /** Vue 3D du mode avancé : la scène (stage.ts) et la sélection au clic. */
  import { onDestroy, onMount } from 'svelte';
  import type { WatchConfig } from '../core/config/types';
  import type { Layer } from '../render3d/watch';
  import type { Verdict } from './bench';
  import type { AdvancedStage } from './stage';

  interface Props {
    config: WatchConfig;
    focus: readonly Layer[] | null;
    verdict: Verdict;
    onpick: (layer: Layer | null) => void;
  }
  let { config, focus, verdict, onpick }: Props = $props();

  let canvas: HTMLCanvasElement;
  let stage = $state.raw<AdvancedStage | null>(null);
  let loading = $state(true);
  let down: { x: number; y: number } | null = null;

  onMount(() => {
    let cancelled = false;
    // Three.js se charge à la demande : la vue vectorielle s'affiche sans l'attendre.
    void import('./stage').then(({ AdvancedStage }) => {
      if (!cancelled) stage = new AdvancedStage(canvas);
    });
    return () => (cancelled = true);
  });
  onDestroy(() => stage?.dispose());

  $effect(() => {
    if (!stage) return;
    const current = stage;
    loading = true;
    void current.setConfig(config).then(() => (loading = false));
  });
  $effect(() => stage?.setFocus(focus));
  $effect(() => stage?.setEnvelope(config.movement, verdict));

  function pointerdown(event: PointerEvent) {
    down = { x: event.clientX, y: event.clientY };
  }
  function pointerup(event: PointerEvent) {
    if (!down || !stage) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    down = null;
    // Un glisser tourne la montre ; un clic sélectionne l'élément sous le pointeur.
    if (moved > 4) return;
    const rect = canvas.getBoundingClientRect();
    onpick(stage.pick(event.clientX - rect.left, event.clientY - rect.top));
  }
</script>

<canvas
  bind:this={canvas}
  class="viewport-3d"
  class:loading
  aria-label="Vue 3D de la montre : glisser pour tourner, molette pour zoomer"
  onpointerdown={pointerdown}
  onpointerup={pointerup}
></canvas>

<style>
  .viewport-3d {
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
    transition: opacity 200ms var(--ease-out);
  }
  .viewport-3d.loading {
    opacity: 0.85;
  }
</style>
