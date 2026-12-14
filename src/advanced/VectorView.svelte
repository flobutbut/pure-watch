<script lang="ts">
  /**
   * Vue vectorielle : la montre de face, en traits. Les éléments hors sélection passent en
   * transparence ; l'enveloppe du mouvement reste au centre, verte ou rouge.
   */
  import type { WatchConfig } from '../core/config/types';
  import { formatNumber } from '../core/i18n/locale';
  import type { Verdict } from './bench';
  import { ENVELOPE_COLORS, GHOST_OPACITY } from './look';
  import type { NodeId } from './tree';
  import { vectorDrawing } from './vector';

  interface Props {
    config: WatchConfig;
    /** Éléments mis en avant (la sélection et ses descendants) ; null : toute la montre. */
    focus: ReadonlySet<NodeId> | null;
    verdict: Verdict;
    onpick: (node: NodeId | null) => void;
  }
  let { config, focus, verdict, onpick }: Props = $props();

  const drawing = $derived(vectorDrawing(config));
  const [x, y, w, h] = $derived(drawing.viewBox);
  const envelope = $derived(ENVELOPE_COLORS[verdict]);
  const diameterFocus = $derived(!focus || focus.has('case'));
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
      class:filled={shape.fill}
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

  <g class="dimension" opacity={diameterFocus ? 1 : GHOST_OPACITY}>
    <path
      d="M{-drawing.diameter.half},{drawing.diameter.y}H{drawing.diameter.half}M{-drawing.diameter
        .half},{drawing.diameter.y - 1}v2M{drawing.diameter.half},{drawing.diameter.y - 1}v2"
    />
    <text x="0" y={drawing.diameter.y - 0.8} text-anchor="middle">
      Ø {formatNumber(drawing.diameter.value, 'fr', 1)}
    </text>
  </g>

  {#if drawing.movementRadius}
    <g class="envelope" style:--envelope={envelope} data-verdict={verdict}>
      <circle r={drawing.movementRadius} />
      <path d="M-1.2,0H1.2M0,-1.2V1.2" />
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
  .shape.filled.thin {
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
  .envelope circle,
  .envelope path {
    fill: none;
    stroke: var(--envelope);
    stroke-width: 1.4;
    vector-effect: non-scaling-stroke;
  }
  .envelope circle {
    stroke-dasharray: 5 4;
  }
</style>
