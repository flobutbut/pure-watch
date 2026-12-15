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
    /** Zoom à la molette et déplacement de la vue (pas dans l'encart). */
    zoomable?: boolean;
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
    zoomable = true,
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

  // Zoom : centre et facteur par rapport au cadrage d'ensemble ; null = tout voir.
  const MAX_ZOOM = 16;
  let view = $state.raw<{ cx: number; cy: number; zoom: number } | null>(null);
  const box = $derived.by((): [number, number, number, number] => {
    const [fx, fy, fw, fh] = drawing.viewBox;
    if (!view) return [fx, fy, fw, fh];
    const w = fw / view.zoom;
    const h = fh / view.zoom;
    return [view.cx - w / 2, view.cy - h / 2, w, h];
  });
  const zoom = $derived(view?.zoom ?? 1);
  // Changer de face recadre l'ensemble.
  $effect(() => {
    void side;
    view = null;
  });
  /** Taille des poignées à l'écran, en mm du dessin : constante quel que soit le zoom. */
  const knob = $derived(box[2] / 170);

  /** Point de l'écran en coordonnées du dessin. */
  function toSvg(clientX: number, clientY: number): DOMPoint {
    return new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()!.inverse());
  }

  /** Zoom d'un facteur autour d'un point du dessin, qui reste sous le curseur. */
  function zoomAt(px: number, py: number, factor: number) {
    const [bx, by, bw, bh] = box;
    const next = Math.min(MAX_ZOOM, Math.max(1, zoom * factor));
    if (next === 1) {
      view = null;
      return;
    }
    const k = zoom / next;
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    view = { cx: px + (cx - px) * k, cy: py + (cy - py) * k, zoom: next };
  }

  // La molette (et le pincement du pavé tactile, qui arrive en molette avec Ctrl) zoome
  // sous le curseur. Écouteur non passif : la page ne défile pas.
  $effect(() => {
    if (!zoomable) return;
    const target = svg;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      const speed = event.ctrlKey ? 0.01 : 0.002;
      const factor = Math.exp(-event.deltaY * unit * speed);
      const point = toSvg(event.clientX, event.clientY);
      zoomAt(point.x, point.y, factor);
    };
    target.addEventListener('wheel', wheel, { passive: false });
    return () => target.removeEventListener('wheel', wheel);
  });

  // Glisser hors d'un nœud (ou au bouton du milieu) déplace la vue zoomée.
  let pan: { x: number; y: number; cx: number; cy: number; scale: number; moved: boolean } | null =
    null;
  function startPan(event: PointerEvent) {
    if (!zoomable || !view || (event.button !== 0 && event.button !== 1)) return;
    if (event.button === 1) event.preventDefault();
    svg.setPointerCapture(event.pointerId);
    pan = {
      x: event.clientX,
      y: event.clientY,
      cx: view.cx,
      cy: view.cy,
      scale: svg.getScreenCTM()!.a,
      moved: false,
    };
  }
  function movePan(event: PointerEvent): boolean {
    if (!pan || !view) return false;
    const dx = event.clientX - pan.x;
    const dy = event.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx, dy) < 3) return true;
    pan.moved = true;
    dragged = true;
    view = { ...view, cx: pan.cx - dx / pan.scale, cy: pan.cy - dy / pan.scale };
    return true;
  }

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
    if (movePan(event)) return;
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
    if (pan) {
      pan = null;
      return;
    }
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
  const [x, y, w, h] = $derived(box);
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
  onpointerdown={startPan}
  onpointermove={move}
  onpointerup={release}
  ondblclick={() => (view = null)}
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
        // Le clic qui termine un déplacement de la vue ne sélectionne pas.
        if (dragged) dragged = false;
        else onpick(shape.node);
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
      font-size={1.6 / zoom}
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

{#if zoomable && view}
  <button class="fit" onclick={() => (view = null)} title="Tout voir (double-clic)">
    {Math.round(zoom * 100)} % · Ajuster
  </button>
{/if}

<style>
  .fit {
    position: absolute;
    top: 52px;
    right: 16px;
    padding: 4px 8px;
    border: 0;
    border-radius: 6px;
    background: var(--bg);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.06);
    font: inherit;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
    cursor: pointer;
  }
  .fit:hover {
    color: var(--text);
  }
  .vector {
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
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
