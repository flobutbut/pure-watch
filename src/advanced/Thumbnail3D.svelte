<script lang="ts">
  /**
   * Montre en 3D dans l'encart de la vue vectorielle. Même scène que la vue 3D, en petit :
   * on la fait tourner à la souris sans rien reconstruire ; elle ne se reconstruit qu'à
   * chaque modification validée (fin d'un geste), au premier moment libre.
   */
  import { onDestroy, onMount } from 'svelte';
  import type { WatchConfig } from '../core/config/types';
  import type { Layer } from '../render3d/watch';
  import type { Verdict } from './bench';
  import type { AdvancedStage } from './stage';

  interface Props {
    config: WatchConfig;
    focus: readonly Layer[] | null;
    verdict: Verdict;
    onready?: () => void;
  }
  let { config, focus, verdict, onready }: Props = $props();

  let canvas: HTMLCanvasElement;
  let stage = $state.raw<AdvancedStage | null>(null);

  onMount(() => {
    let cancelled = false;
    void import('./stage').then(({ AdvancedStage }) => {
      if (cancelled) return;
      const created = new AdvancedStage(canvas, false);
      created.setView(24, 26, 150);
      created.setOrbit(true);
      stage = created;
    });
    return () => (cancelled = true);
  });
  onDestroy(() => stage?.dispose());

  // Jamais dans l'image qui suit le geste : la vue vectorielle se met à jour d'abord.
  $effect(() => {
    if (!stage) return;
    const target = stage;
    const next = config;
    const run = () => void target.setConfig(next).then(() => onready?.());
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(run, { timeout: 1000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(run, 50);
    return () => clearTimeout(id);
  });
  $effect(() => stage?.setFocus(focus));
  $effect(() => stage?.setEnvelope(config.movement, verdict));
</script>

<canvas bind:this={canvas} data-testid="thumbnail-3d"></canvas>

<style>
  canvas {
    width: 100%;
    height: 100%;
    display: block;
    cursor: grab;
    touch-action: none;
  }
  canvas:active {
    cursor: grabbing;
  }
</style>
