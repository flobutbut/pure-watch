<script lang="ts">
  /**
   * Vue vectorielle : la montre de face, en traits. Les éléments hors sélection passent en
   * transparence ; l'enveloppe du mouvement reste au centre, verte ou rouge.
   */
  import type { WatchConfig } from '../core/config/types';
  import type { Verdict } from './bench';
  import { ENVELOPE_COLORS, GHOST_OPACITY } from './look';
  import type { NodeId } from './tree';
  import { sideDrawing, vectorDrawing, type VectorSide } from './vector';

  interface Props {
    config: WatchConfig;
    /** Éléments mis en avant (la sélection et ses descendants) ; null : toute la montre. */
    focus: ReadonlySet<NodeId> | null;
    verdict: Verdict;
    /** Face (cadran) ou côté (profil depuis 3 h). */
    side: VectorSide;
    onpick: (node: NodeId | null) => void;
  }
  let { config, focus, verdict, side, onpick }: Props = $props();

  const drawing = $derived(side === 'side' ? sideDrawing(config) : vectorDrawing(config));
  const [x, y, w, h] = $derived(drawing.viewBox);
  const envelope = $derived(ENVELOPE_COLORS[verdict]);
  const dimensionFocus = $derived(!focus || focus.has(drawing.dimension.node));
</script>

<!-- Au clavier, l'arborescence sélectionne et Échap désélectionne : la souris s'ajoute ici. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg
  class="vector"
  viewBox="{x} {y} {w} {h}"
  role="img"
  aria-label="Vue vectorielle de la montre"
  onclick={() => onpick(null)}
>
  {#each drawing.shapes as shape, i (i)}
    <path
      class="shape {shape.weight}"
      class:filled={shape.fill === 'light'}
      class:dark={shape.fill === 'dark'}
      class:dashed={shape.dashed}
      d={shape.d}
      opacity={!focus || [shape.node, ...(shape.also ?? [])].some((n) => focus.has(n))
        ? 1
        : GHOST_OPACITY}
      data-node={shape.node}
      onclick={(event) => {
        event.stopPropagation();
        onpick(shape.node);
      }}
      role="presentation"
    />
  {/each}

  <g class="dimension" opacity={dimensionFocus ? 1 : GHOST_OPACITY}>
    <path d={drawing.dimension.d} />
    <text
      x={drawing.dimension.x}
      y={drawing.dimension.y}
      text-anchor={side === 'side' ? 'start' : 'middle'}
    >
      {drawing.dimension.label}
    </text>
  </g>

  {#if drawing.envelope}
    <g class="envelope" style:--envelope={envelope} data-verdict={verdict}>
      <path class="outline" d={drawing.envelope.outline} />
      <path d={drawing.envelope.axis} />
    </g>
  {/if}
</svg>

<style>
  .vector {
    width: 100%;
    height: 100%;
    display: block;
  }
  .shape {
    fill: none;
    stroke: #6f6f6b;
    vector-effect: non-scaling-stroke;
    cursor: pointer;
    transition: opacity 160ms var(--ease-out);
  }
  .shape.strong {
    stroke-width: 1.4;
  }
  .shape.thin {
    stroke-width: 1;
  }
  .shape.dashed {
    stroke-dasharray: 2 3;
    pointer-events: none;
  }
  .shape.filled {
    fill: #fbfbfa;
  }
  .shape.dark {
    fill: #bdbdb8;
  }
  .dimension path {
    stroke: #8a8a86;
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
    fill: none;
  }
  .dimension text {
    font-size: 1.6px;
    fill: #555;
  }
  .envelope {
    pointer-events: none;
  }
  .envelope path {
    fill: none;
    stroke: var(--envelope);
    stroke-width: 1.4;
    vector-effect: non-scaling-stroke;
  }
  .envelope .outline {
    stroke-dasharray: 5 4;
  }
</style>
