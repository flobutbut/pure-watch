<script lang="ts">
  /**
   * Miniature 3D posée sur la vue vectorielle. Même scène que la vue 3D, en petit et sans
   * caméra à tourner : elle ne se reconstruit qu'à chaque modification validée (fin d'un
   * geste), et ne redessine rien entre deux. Un clic ouvre la vue 3D.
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
    onopen: () => void;
  }
  let { config, focus, verdict, onopen }: Props = $props();

  let canvas: HTMLCanvasElement;
  let stage = $state.raw<AdvancedStage | null>(null);
  let ready = $state(false);

  onMount(() => {
    let cancelled = false;
    void import('./stage').then(({ AdvancedStage }) => {
      if (cancelled) return;
      stage = new AdvancedStage(canvas, false);
      stage.setView(24, 26, 150);
    });
    return () => (cancelled = true);
  });
  onDestroy(() => stage?.dispose());

  // Reconstruite au premier moment libre, jamais dans l'image qui suit le geste : la vue
  // vectorielle se met à jour d'abord, la miniature suit.
  $effect(() => {
    if (!stage) return;
    const target = stage;
    const next = config;
    const run = () => void target.setConfig(next).then(() => (ready = true));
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

<button
  class="thumbnail"
  class:ready
  onclick={onopen}
  aria-label="Ouvrir la vue 3D"
  title="Ouvrir la vue 3D"
>
  <canvas bind:this={canvas}></canvas>
  <span>3D</span>
</button>

<style>
  .thumbnail {
    position: absolute;
    left: 16px;
    bottom: 16px;
    width: 200px;
    height: 150px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: var(--bg);
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.06),
      0 4px 16px rgb(0 0 0 / 0.06);
    overflow: hidden;
    cursor: pointer;
    opacity: 0;
    transition: opacity 240ms var(--ease-out);
  }
  .thumbnail.ready {
    opacity: 1;
  }
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  span {
    position: absolute;
    top: 6px;
    left: 8px;
    font-size: 10px;
    color: var(--muted);
  }
</style>
