<script lang="ts">
  /**
   * Vue vectorielle : la montre de face, en traits. Les éléments hors sélection passent en
   * transparence ; l'enveloppe du mouvement reste au centre, verte ou rouge.
   */
  import type { CaseOutline, OutlineNode, WatchConfig } from '../core/config/types';
  import { editNode, radiusTable, withOutline } from '../core/geometry/custom-shape';
  import type { Verdict } from './bench';
  import { ENVELOPE_COLORS, GHOST_OPACITY } from './look';
  import type { NodeId } from './tree';
  import { sideDrawing, vectorDrawing, type VectorSide } from './vector';
  import { profileControls } from './profile';
  import { lugControls } from './lug-plan';

  interface Props {
    config: WatchConfig;
    /** Éléments mis en avant (la sélection et ses descendants) ; null : toute la montre. */
    focus: ReadonlySet<NodeId> | null;
    verdict: Verdict;
    /** Face (cadran) ou côté (profil depuis 3 h). */
    side: VectorSide;
    onpick: (node: NodeId | null) => void;
    /** Contour en édition (boîtier sélectionné, vue de face), ou null. */
    outline?: CaseOutline | null;
    /** Fin d'un glisser : le contour modifié. */
    onoutline?: (outline: CaseOutline) => void;
    /** Nœuds du profil éditables (vue de côté, boîtier ou cornes sélectionnés). */
    profile?: boolean;
    /** Nœuds des cornes éditables (vue de face, boîtier ou cornes sélectionnés). */
    lugs?: boolean;
    /** Fin d'un glisser sur le profil ou les cornes : la montre modifiée. */
    onconfig?: (config: WatchConfig) => void;
  }
  let {
    config,
    focus,
    verdict,
    side,
    onpick,
    outline = null,
    onoutline,
    profile = false,
    lugs = false,
    onconfig,
  }: Props = $props();

  // Pendant un glisser, la montre suit le contour en cours ; il n'est validé qu'au lâcher.
  let draft = $state.raw<CaseOutline | null>(null);
  let profileDraft = $state.raw<WatchConfig | null>(null);
  const shown = $derived(profileDraft ?? (draft ? withOutline(config, draft) : config));
  // Nœuds contraints : profil de côté, cornes de face. Chacun pilote un réglage existant.
  const controlsOf = (c: WatchConfig) =>
    side === 'side' ? (profile ? profileControls(c) : []) : lugs ? lugControls(c) : [];
  const controls = $derived(controlsOf(shown));
  /** Du dessin (mm, y vers le bas) au modèle : de côté X = -y, de face X = x. */
  const toModel = (vx: number, vy: number): [number, number] =>
    side === 'side' ? [-vx, -vy] : [vx, -vy];
  const toDrawing = (mx: number, my: number): [number, number] =>
    side === 'side' ? [-mx, -my] : [mx, -my];
  const ROUND_CONTROLS = new Set(['dome', 'descent', 'lug-swell', 'lug-root']);
  let profileDrag: { control: string; start: WatchConfig } | null = null;

  function grabControl(event: PointerEvent, id: string) {
    event.stopPropagation();
    svg.setPointerCapture(event.pointerId);
    profileDrag = { control: id, start: config };
    dragged = false;
  }
  const drawing = $derived(side === 'side' ? sideDrawing(shown) : vectorDrawing(shown));
  const editing = $derived(side === 'front' ? (draft ?? outline) : null);
  const R = $derived(config.case.diameterMm / 2);
  /** Taille des poignées à l'écran, en mm du dessin. */
  const knob = $derived(drawing.viewBox[2] / 170);

  let svg: SVGSVGElement;
  let drag: { index: number; part: 'node' | 'in' | 'out'; start: OutlineNode } | null = null;
  let dragged = false;

  /** Point du pointeur, en coordonnées normalisées du contour (y vers 12 h). */
  function pointer(event: PointerEvent): [number, number] {
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.getScreenCTM()!.inverse(),
    );
    return [point.x / R, -point.y / R];
  }

  /** Nœud en coordonnées du dessin (mm, y vers le bas). */
  const toView = (node: OutlineNode) =>
    node.map((v, k) => (k % 2 ? -v : v) * R) as unknown as OutlineNode;

  function grab(event: PointerEvent, index: number, part: 'node' | 'in' | 'out') {
    if (!editing) return;
    event.stopPropagation();
    svg.setPointerCapture(event.pointerId);
    drag = { index, part, start: [...editing.nodes[index]!] as OutlineNode };
    dragged = false;
  }

  function move(event: PointerEvent) {
    if (profileDrag) {
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
        svg.getScreenCTM()!.inverse(),
      );
      const start = profileDrag.start;
      const control = controlsOf(start).find((c) => c.id === profileDrag!.control);
      if (!control) return;
      profileDraft = control.apply(start, ...toModel(point.x, point.y));
      dragged = true;
      return;
    }
    if (!drag || !editing) return;
    const [px, py] = pointer(event);
    const [x, y, ix, iy, ox, oy] = drag.start;
    let node: OutlineNode;
    if (drag.part === 'node') {
      // Le nœud emporte ses poignées.
      const dx = px - x;
      const dy = py - y;
      node = [px, py, ix + dx, iy + dy, ox + dx, oy + dy];
    } else {
      // Tangente continue : la poignée opposée s'aligne et garde sa longueur.
      const [ax, ay] = drag.part === 'out' ? [ix, iy] : [ox, oy];
      const length = Math.hypot(ax - x, ay - y);
      const dx = px - x;
      const dy = py - y;
      const l = Math.hypot(dx, dy) || 1;
      const opposite: [number, number] = [x - (dx / l) * length, y - (dy / l) * length];
      node = drag.part === 'out' ? [x, y, ...opposite, px, py] : [x, y, px, py, ...opposite];
    }
    const next = editNode(draft ?? outline!, drag.index, node);
    // Un contour qui se replierait sur lui-même est refusé : le nœud s'arrête à la limite.
    if (!radiusTable(next.nodes)) return;
    dragged = true;
    draft = next;
  }

  function release() {
    if (profileDrag) {
      profileDrag = null;
      if (profileDraft && dragged) onconfig?.(profileDraft);
      profileDraft = null;
      return;
    }
    if (!drag) return;
    drag = null;
    if (draft && dragged) onoutline?.(draft);
    draft = null;
  }
  const [x, y, w, h] = $derived(drawing.viewBox);
  const envelope = $derived(ENVELOPE_COLORS[verdict]);
  const dimensionFocus = $derived(!focus || focus.has(drawing.dimension.node));
</script>

<!-- Au clavier, l'arborescence sélectionne et Échap désélectionne : la souris s'ajoute ici. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg
  bind:this={svg}
  class="vector"
  viewBox="{x} {y} {w} {h}"
  role="img"
  aria-label="Vue vectorielle de la montre"
  onclick={() => {
    // Le clic qui termine un glisser ne désélectionne pas.
    if (dragged) dragged = false;
    else onpick(null);
  }}
  onpointermove={move}
  onpointerup={release}
  onpointercancel={release}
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
  {#if controls.length}
    <g class="nodes">
      {#each controls as control (control.id)}
        {#each control.points as [mx, my], k (k)}
          {@const [vx, vy] = toDrawing(mx, my)}
          {@const roundNode = ROUND_CONTROLS.has(control.id)}
          <rect
            class="node"
            class:round-node={roundNode}
            data-testid="profile-node"
            data-control={control.id}
            x={vx - knob}
            y={vy - knob}
            width={knob * 2}
            height={knob * 2}
            rx={roundNode ? knob : 0}
            role="presentation"
            onpointerdown={(event) => grabControl(event, control.id)}
          >
            <title>{control.label}</title>
          </rect>
        {/each}
      {/each}
    </g>
  {/if}

  {#if editing}
    <g class="nodes" style:--knob="{knob}px">
      {#each editing.nodes as node, i (i)}
        {@const [nx, ny, ix, iy, ox, oy] = toView(node)}
        {#if Math.hypot(ix - nx, iy - ny) > 1e-3 || Math.hypot(ox - nx, oy - ny) > 1e-3}
          <path class="handle-line" d="M{ix},{iy}L{nx},{ny}L{ox},{oy}" />
          {#each [['in', ix, iy], ['out', ox, oy]] as const as [part, hx, hy] (part)}
            <circle
              class="handle"
              cx={hx}
              cy={hy}
              r={knob * 0.8}
              role="presentation"
              onpointerdown={(event) => grab(event, i, part)}
            />
          {/each}
        {/if}
        <rect
          class="node"
          data-testid="outline-node"
          x={nx - knob}
          y={ny - knob}
          width={knob * 2}
          height={knob * 2}
          role="presentation"
          onpointerdown={(event) => grab(event, i, 'node')}
        />
      {/each}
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
  .nodes .node {
    fill: #fff;
    stroke: #1b6ef3;
    stroke-width: 1.2;
    vector-effect: non-scaling-stroke;
    cursor: move;
  }
  .nodes .handle {
    fill: #1b6ef3;
    cursor: pointer;
  }
  .nodes .handle-line {
    fill: none;
    stroke: #1b6ef3;
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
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
