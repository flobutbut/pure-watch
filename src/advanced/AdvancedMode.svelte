<script lang="ts">
  import { SvelteSet } from 'svelte/reactivity';
  /**
   * Mode avancé, mise en page de logiciel : à gauche l'arborescence de la montre, au centre
   * le modèle (3D ou vectoriel) avec l'enveloppe du mouvement et le bench, à droite les
   * propriétés de l'élément sélectionné. Il part de la montre en cours du configurateur.
   */
  import type { Catalog, RowDef } from '../core/catalog/types';
  import {
    CASE_DIMENSIONS,
    caseDimensionsError,
    withCaseDimensions,
  } from '../core/config/case-dimensions';
  import type { WatchConfig } from '../core/config/types';
  import { configUrl } from '../core/config/url';
  import { formatNumber } from '../core/i18n/locale';
  import { MOVEMENTS } from '../core/movement/movements';
  import { applyVariant, variantIndexFromConfig } from '../core/nav/selection';
  import type { Layer } from '../render3d/watch';
  import { bench, envelopeLabel, VERDICT_LABEL, withAutoMovement } from './bench';
  import Icon from './Icon.svelte';
  import { buildTree, findNode, flatten, type NodeId, type TreeNode } from './tree';
  import VectorView from './VectorView.svelte';
  import type { CaseOutline } from '../core/config/types';
  import { isOutlineShape, outlineOf, withOutline } from '../core/geometry/custom-shape';
  import type { VectorSide } from './vector';
  import Viewport3D from './Viewport3D.svelte';
  import Thumbnail3D from './Thumbnail3D.svelte';
  import Inset from './Inset.svelte';

  let { catalog, config: initial }: { catalog: Catalog; config: WatchConfig } = $props();

  // Historique des modifications (annuler / rétablir) ; la montre en cours est la dernière.
  let auto = $state(true);
  let past = $state.raw<WatchConfig[]>([]);
  let future = $state.raw<WatchConfig[]>([]);
  // svelte-ignore state_referenced_locally
  let config = $state.raw<WatchConfig>(withAutoMovement(initial));
  let selected = $state<NodeId | null>('case');
  let mode = $state<'3d' | 'vector'>('vector');
  /** Largeur de l'encart, gardée quand on intervertit les vues. */
  let insetWidth = $state(200);
  let thumbnailReady = $state(false);
  const swapMode = () => (mode = mode === '3d' ? 'vector' : '3d');
  let side = $state<VectorSide>('front');
  // Symétries du contour : actives par défaut, reprises du contour dessiné s'il y en a un.
  // svelte-ignore state_referenced_locally
  let symmetry = $state({
    ...(initial.case.outline?.symmetry ?? { vertical: true, horizontal: true }),
  });
  const drawn = $derived(isOutlineShape(config.case.shape) && Boolean(config.case.outline));
  /** Contour éditable : le boîtier sélectionné, en vue de face. */
  const editedOutline = $derived<CaseOutline | null>(
    selected === 'case' && mode === 'vector' && side === 'front'
      ? { ...outlineOf(config), symmetry: { ...symmetry } }
      : null,
  );
  const baseName = $derived(
    catalog.rows
      .find((row) => row.id === 'case-shape')
      ?.variants.find((v) => v.value === outlineOf(config).base)?.i18n.name ?? '',
  );
  function resetOutline() {
    commit({ ...config, case: { ...config.case, shape: outlineOf(config).base } });
  }
  const collapsed = new SvelteSet<NodeId>();

  const tree = $derived(buildTree(catalog, config));
  const node = $derived(selected ? findNode(tree, selected) : undefined);
  /** Éléments mis en avant : la sélection et ses descendants (la montre entière : aucun). */
  const focusNodes = $derived(
    node && node.id !== 'watch' ? new Set(flatten(node).map((n) => n.id)) : null,
  );
  const focusLayers = $derived<readonly Layer[] | null>(
    node && node.id !== 'watch' ? [...new Set(flatten(node).flatMap((n) => n.layers))] : null,
  );
  const entries = $derived(bench(config));
  const current = $derived(entries.find((entry) => entry.movement.id === config.movement));
  const verdict = $derived(current?.verdict ?? 'check');
  const configuratorHref = $derived(configUrl(config, new URL('/', location.href)).href);

  // L'adresse garde la montre en cours : un rechargement repart d'ici.
  $effect(() => {
    history.replaceState(history.state, '', configUrl(config, new URL(location.href)).href);
  });

  function commit(next: WatchConfig) {
    // Une forme prédéfinie choisie remplace le contour dessiné.
    if (next.case.outline && !isOutlineShape(next.case.shape)) {
      const { outline: stale, ...rest } = next.case;
      void stale;
      next = { ...next, case: rest };
    }
    const settled = auto ? withAutoMovement(next) : next;
    if (settled === config) return;
    past = [...past, config];
    future = [];
    config = settled;
  }
  function undo() {
    const previous = past.at(-1);
    if (!previous) return;
    future = [config, ...future];
    past = past.slice(0, -1);
    config = previous;
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    past = [...past, config];
    future = future.slice(1);
    config = next;
  }

  function setAuto(value: boolean) {
    auto = value;
    if (value) commit(config);
  }
  function chooseMovement(id: string) {
    // Choisir un calibre à la main suspend la bascule automatique.
    auto = false;
    if (id !== config.movement) commit({ ...config, movement: id });
  }

  /** Dans le panneau d'un élément, son nom est sous-entendu : « Matière du boîtier » → « Matière ». */
  const shortLabel = (name: string) =>
    name.replace(/ (du boîtier|du cadran|de la couronne|de lunette|du réhaut|de trotteuse)$/, '');

  function setRow(row: RowDef, value: string) {
    commit(applyVariant(config, row, Number(value)));
  }

  const LAYER_NODE: Partial<Record<Layer, NodeId>> = {
    strap: 'strap',
    case: 'case',
    rehaut: 'rehaut',
    lugs: 'lugs',
    crown: 'crown',
    dial: 'dial',
    print: 'dial',
    indices: 'indices',
    hands: 'hour-minute',
    seconds: 'seconds',
  };

  function toggle(id: NodeId) {
    if (!collapsed.delete(id)) collapsed.add(id);
  }

  // Champs de cotes du boîtier : saisie libre, validée à la sortie du champ.
  type DimensionKey = (typeof CASE_DIMENSIONS)[number]['key'];
  let drafts = $state<Partial<Record<DimensionKey, string>>>({});
  let dimensionError = $state('');
  const mm = (value: number) => formatNumber(value, 'fr', 1);
  function commitDimension(key: DimensionKey) {
    const raw = drafts[key];
    if (raw === undefined) return;
    const value = Number(raw.replace(',', '.').replace(/\s*mm$/, ''));
    const values = {
      diameterMm: config.case.diameterMm,
      thicknessMm: config.case.thicknessMm,
      lugToLugMm: config.case.lugToLugMm,
      lugWidthMm: config.case.lugWidthMm,
      [key]: value,
    };
    dimensionError = caseDimensionsError(config, values);
    if (dimensionError) return;
    drafts = { ...drafts, [key]: undefined };
    commit(withCaseDimensions(config, values));
  }
  const DIMENSION_LABELS: Record<DimensionKey, string> = {
    diameterMm: 'Ø',
    thicknessMm: 'H',
    lugToLugMm: 'Corne à corne',
    lugWidthMm: 'Entre-cornes',
  };

  /** Le diamètre minimal pour que le calibre en cours passe, quand c'est la largeur qui bloque. */
  const tooNarrow = $derived(
    current?.verdict === 'fail' && current.notes.some((note) => note.includes('étroit')),
  );

  function keydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (target.closest('input, select, textarea')) return;
    const mod = event.metaKey || event.ctrlKey;
    if (mod && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if (mod && event.key.toLowerCase() === 'y') {
      event.preventDefault();
      redo();
    } else if (event.key === 'Escape') selected = null;
  }
</script>

<svelte:window onkeydown={keydown} />

{#snippet treeRow(item: TreeNode, depth: number)}
  {@const open = !collapsed.has(item.id)}
  <li
    role="treeitem"
    aria-selected={selected === item.id}
    aria-expanded={item.children.length ? open : undefined}
  >
    <div class="tree-row" class:selected={selected === item.id} style:--depth={depth}>
      {#if item.children.length}
        <button
          class="disclosure"
          class:closed={!open}
          aria-label={open ? 'Replier' : 'Déplier'}
          onclick={() => toggle(item.id)}
        >
          <Icon name="chevron" />
        </button>
      {:else}
        <span class="disclosure"></span>
      {/if}
      <button class="tree-label" onclick={() => (selected = item.id)}>
        <Icon name={item.icon} />
        <span class="name">{item.label}</span>
        <span class="detail">{item.detail}</span>
      </button>
    </div>
    {#if item.children.length && open}
      <ul role="group">
        {#each item.children as child (child.id)}
          {@render treeRow(child, depth + 1)}
        {/each}
      </ul>
    {/if}
  </li>
{/snippet}

{#snippet rowSelect(row: RowDef)}
  <label class="field">
    <span class="field-label">{shortLabel(row.i18n.name)}</span>
    <select
      value={row.id === 'case-shape' && drawn
        ? 'drawn'
        : String(variantIndexFromConfig(row, config))}
      onchange={(e) => setRow(row, e.currentTarget.value)}
    >
      {#if row.id === 'case-shape' && drawn}
        <option value="drawn" disabled>Dessiné</option>
      {/if}
      {#each row.variants as variant, i (i)}
        <option value={String(i)}>{variant.i18n.name}</option>
      {/each}
    </select>
    <Icon name="chevron" />
  </label>
{/snippet}

{#snippet dimension(key: DimensionKey)}
  <label class="field number" class:invalid={dimensionError && drafts[key] !== undefined}>
    <span class="field-label">{DIMENSION_LABELS[key]}</span>
    <input
      inputmode="decimal"
      value={drafts[key] ?? `${mm(config.case[key])} mm`}
      oninput={(e) => (drafts = { ...drafts, [key]: e.currentTarget.value })}
      onchange={() => commitDimension(key)}
      onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  </label>
{/snippet}

{#snippet movementNotes()}
  <section class="section">
    <h3>Mouvement</h3>
    {#if current}
      <ul class="notes">
        {#if current.notes.length === 0}
          <li class="pass"><Icon name="ok" />{current.movement.name} passe sans adaptation</li>
        {/if}
        {#each current.notes as note, i (i)}
          {@const blocking = current.verdict === 'fail' && i === 0}
          <li class:fail={blocking} class:warn={!blocking}>
            <Icon name={blocking ? 'no' : 'warn'} />{note}
          </li>
        {/each}
        {#if current.verdict === 'fail' && !entries.some((e) => e.verdict === 'pass')}
          <li class="warn">
            <Icon name="warn" />Aucun calibre du bench ne passe : agrandir le boîtier ou ajouter un
            calibre
          </li>
        {/if}
      </ul>
    {/if}
  </section>
{/snippet}

<div class="advanced">
  <aside class="panel left" aria-label="Éléments de la montre">
    <header class="panel-head">
      <a class="brand" href={configuratorHref} title="Revenir au configurateur avec cette montre">
        <Icon name="back" /><span>Épure</span>
      </a>
      <span class="badge">Avancé</span>
      <span class="spacer"></span>
      <button
        class="icon-button"
        onclick={undo}
        disabled={!past.length}
        aria-label="Annuler"
        title="Annuler (Ctrl Z)"
      >
        <Icon name="undo" />
      </button>
      <button
        class="icon-button"
        onclick={redo}
        disabled={!future.length}
        aria-label="Rétablir"
        title="Rétablir (Ctrl Maj Z)"
      >
        <Icon name="redo" />
      </button>
    </header>
    <h2 class="panel-title">Éléments</h2>
    <ul class="tree" role="tree" aria-label="Éléments">
      {@render treeRow(tree, 0)}
    </ul>
  </aside>

  <main class="center">
    <div class="toolbar">
      <div class="segmented" role="radiogroup" aria-label="Mode de vue">
        <button
          role="radio"
          aria-checked={mode === '3d'}
          class:on={mode === '3d'}
          onclick={() => (mode = '3d')}
        >
          3D
        </button>
        <button
          role="radio"
          aria-checked={mode === 'vector'}
          class:on={mode === 'vector'}
          onclick={() => (mode = 'vector')}
        >
          Vectoriel
        </button>
      </div>
      {#if mode === 'vector'}
        <span class="divider"></span>
        <button class="tool on" aria-pressed="true"><Icon name="pointer" />Sélection</button>
      {:else}
        <span class="hint">Glisser pour tourner · molette pour zoomer</span>
      {/if}
    </div>

    <div class="viewport" data-mode={mode}>
      {#if mode === '3d'}
        <Viewport3D
          {config}
          focus={focusLayers}
          {verdict}
          onpick={(layer) => (selected = layer ? (LAYER_NODE[layer] ?? null) : null)}
        />
      {:else}
        <VectorView
          {config}
          focus={focusNodes}
          {verdict}
          {side}
          outline={editedOutline}
          onoutline={(o) => commit(withOutline(config, o))}
          profile={selected === 'case' || selected === 'lugs'}
          lugs={selected === 'case' || selected === 'lugs'}
          onconfig={commit}
          onpick={(id) => (selected = id)}
        />
      {/if}

      {#if mode === 'vector'}
        <Inset
          label="3D"
          width={insetWidth}
          onresize={(w) => (insetWidth = w)}
          onswap={swapMode}
          swapLabel="Mettre la 3D en grand"
          ready={thumbnailReady}
        >
          <Thumbnail3D
            {config}
            focus={focusLayers}
            {verdict}
            onready={() => (thumbnailReady = true)}
          />
        </Inset>
        <div class="segmented view-side" role="radiogroup" aria-label="Vue vectorielle">
          {#each [{ value: 'front', label: 'Face' }, { value: 'side', label: 'Côté' }] as const as option (option.value)}
            <button
              role="radio"
              aria-checked={side === option.value}
              class:on={side === option.value}
              onclick={() => (side = option.value)}
            >
              {option.label}
            </button>
          {/each}
        </div>
      {:else}
        <Inset
          label={side === 'side' ? 'Vectoriel · côté' : 'Vectoriel'}
          width={insetWidth}
          onresize={(w) => (insetWidth = w)}
          onswap={swapMode}
          swapLabel="Mettre le vectoriel en grand"
        >
          <VectorView
            {config}
            focus={focusNodes}
            {verdict}
            {side}
            zoomable={false}
            onpick={(id) => (selected = id)}
          />
        </Inset>
      {/if}

      {#if current}
        <p class="envelope-label {verdict}" data-testid="envelope-label">
          <Icon name={verdict === 'pass' ? 'ok' : 'warn'} />{envelopeLabel(current)}
        </p>
      {/if}

      <section class="bench" aria-label="Bench de mouvements">
        <header>
          <Icon name="movement" />
          <h3>Bench de mouvements</h3>
        </header>
        <label class="switch">
          <span>Basculer automatiquement</span>
          <input
            type="checkbox"
            role="switch"
            checked={auto}
            onchange={(e) => setAuto(e.currentTarget.checked)}
          />
        </label>
        <ul>
          {#each entries as entry (entry.movement.id)}
            <li>
              <button
                class:current={entry.movement.id === config.movement}
                onclick={() => chooseMovement(entry.movement.id)}
                aria-pressed={entry.movement.id === config.movement}
              >
                <span class="dot"></span>
                <span class="calibre">
                  <strong>{entry.movement.name}</strong>
                  <small>{entry.summary}</small>
                </span>
                <span class="verdict {entry.verdict}">{VERDICT_LABEL[entry.verdict]}</span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    </div>
  </main>

  <aside class="panel right" aria-label="Propriétés">
    {#if node}
      <header class="panel-head props-head">
        <Icon name={node.icon} />
        <h2>{node.label}</h2>
        {#if node.detail}<span class="badge">{node.detail}</span>{/if}
      </header>

      {#if node.id === 'case'}
        <section class="section">
          <h3>Géométrie</h3>
          {#each node.rows.filter( (r) => ['case-shape', 'case-size'].includes(r.id) ) as row (row.id)}
            {@render rowSelect(row)}
          {/each}
          <div class="pair">
            {@render dimension('diameterMm')}
            {@render dimension('thicknessMm')}
          </div>
          {#if tooNarrow && drafts.diameterMm === undefined}
            <p class="field-error">Trop étroit pour {current?.movement.name}</p>
          {/if}
          {@render dimension('lugWidthMm')}
          {@render dimension('lugToLugMm')}
          {#if dimensionError}<p class="field-error">{dimensionError}</p>{/if}
        </section>
        <section class="section">
          <h3>Contour</h3>
          <p class="hint-text">
            {outlineOf(config).nodes.length} nœuds, fixés par la forme {baseName.toLowerCase()}.
            Glissez-les en vue vectorielle : de face pour le contour et les cornes, de côté pour la
            hauteur et la descente des cornes. Les quatre cornes restent identiques ; leur écart
            suit le bracelet.
          </p>
          {#each [{ key: 'vertical', label: 'Symétrie verticale' }, { key: 'horizontal', label: 'Symétrie horizontale' }] as const as axis (axis.key)}
            <label class="switch field-switch">
              <span>{axis.label}</span>
              <input
                type="checkbox"
                role="switch"
                checked={symmetry[axis.key]}
                onchange={(e) => (symmetry[axis.key] = e.currentTarget.checked)}
              />
            </label>
          {/each}
          {#if drawn}
            <button class="text-button" onclick={resetOutline}>
              Revenir à la forme {baseName.toLowerCase()}
            </button>
          {/if}
        </section>
        <section class="section">
          <h3>Matière</h3>
          {#each node.rows.filter((r) => !['case-shape', 'case-size'].includes(r.id)) as row (row.id)}
            {@render rowSelect(row)}
          {/each}
        </section>
        {@render movementNotes()}
      {:else if node.id === 'movement'}
        <section class="section">
          <h3>Calibre</h3>
          <label class="field">
            <span class="field-label">Calibre</span>
            <select value={config.movement} onchange={(e) => chooseMovement(e.currentTarget.value)}>
              {#each Object.values(MOVEMENTS) as movement (movement.id)}
                <option value={movement.id}>{movement.name}</option>
              {/each}
            </select>
            <Icon name="chevron" />
          </label>
        </section>
        {@render movementNotes()}
      {:else}
        {#if node.rows.length}
          <section class="section">
            <h3>Réglages</h3>
            {#each node.rows as row (row.id)}
              {@render rowSelect(row)}
            {/each}
          </section>
        {:else if node.id !== 'watch'}
          <p class="empty">Cet élément se règle avec son parent.</p>
        {/if}
        {#if node.id === 'watch' || node.id === 'dial'}
          {@render movementNotes()}
        {/if}
      {/if}
    {:else}
      <p class="empty">Sélectionnez un élément dans l'arborescence ou sur la montre.</p>
    {/if}
  </aside>
</div>

<style>
  .advanced {
    --bg: #ffffff;
    --canvas: #efefed;
    --line: #e6e6e3;
    --text: #141414;
    --muted: #8b8b87;
    --field: #f3f3f1;
    --hover: #f4f4f2;
    --selected: #ebebe9;
    --pass: #1f8a4c;
    --pass-bg: #e6f4ea;
    --fail: #c8283a;
    --fail-bg: #fbe9eb;
    --warn: #b26b00;

    display: grid;
    grid-template-columns: 260px minmax(0, 1fr) 300px;
    height: 100dvh;
    background: var(--canvas);
    color: var(--text);
    font-size: 13px;
  }
  button,
  select,
  input {
    font: inherit;
    color: inherit;
  }
  button {
    background: none;
    border: 0;
    padding: 0;
    cursor: pointer;
  }
  h2,
  h3 {
    margin: 0;
  }

  /* Panneaux latéraux. */
  .panel {
    background: var(--bg);
    overflow: auto;
    display: flex;
    flex-direction: column;
  }
  .left {
    border-right: 1px solid var(--line);
  }
  .right {
    border-left: 1px solid var(--line);
  }
  .panel-head {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 48px;
    padding: 0 12px 0 14px;
    flex: none;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--text);
    text-decoration: none;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 18px;
    letter-spacing: 0.01em;
  }
  .brand :global(.icon) {
    color: var(--muted);
  }
  .badge {
    font-size: 11px;
    color: var(--muted);
    background: var(--field);
    border: 1px solid var(--line);
    border-radius: 4px;
    padding: 2px 8px;
    white-space: nowrap;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .spacer {
    flex: 1;
  }
  .icon-button {
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    border-radius: 6px;
  }
  .icon-button:hover:not(:disabled) {
    background: var(--hover);
  }
  .icon-button:disabled {
    color: #c4c4c0;
    cursor: default;
  }
  .panel-title {
    font-size: 13px;
    font-weight: 600;
    padding: 10px 14px 6px;
  }

  /* Arborescence. */
  .tree,
  .tree ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .tree {
    padding: 0 8px 16px;
  }
  .tree-row {
    display: flex;
    align-items: center;
    height: 28px;
    border-radius: 6px;
    padding-left: calc(var(--depth) * 16px);
  }
  .tree-row:hover {
    background: var(--hover);
  }
  .tree-row.selected {
    background: var(--selected);
  }
  .tree-row.selected .name {
    font-weight: 600;
  }
  .disclosure {
    width: 20px;
    height: 28px;
    display: grid;
    place-items: center;
    flex: none;
    color: #555;
  }
  .disclosure.closed :global(.icon) {
    transform: rotate(-90deg);
  }
  .tree-label {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 100%;
    padding-right: 8px;
    text-align: left;
  }
  .name {
    white-space: nowrap;
  }
  .detail {
    margin-left: auto;
    font-size: 11px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 8px;
  }

  /* Centre : barre d'outils et vue. */
  .center {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .toolbar {
    height: 48px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    background: var(--bg);
    border-bottom: 1px solid var(--line);
  }
  .segmented {
    display: flex;
    gap: 2px;
  }
  .segmented button,
  .tool {
    height: 24px;
    padding: 0 8px;
    border-radius: 4px;
    color: var(--muted);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .segmented button.on,
  .tool.on {
    background: var(--text);
    color: #fff;
  }
  .divider {
    width: 1px;
    height: 20px;
    background: var(--line);
    margin: 0 8px;
  }
  .hint {
    color: var(--muted);
    font-size: 11px;
    margin-left: 12px;
  }
  .viewport {
    position: relative;
    flex: 1;
    min-height: 0;
    background-color: var(--canvas);
    background-image:
      linear-gradient(to right, rgb(0 0 0 / 0.045) 1px, transparent 1px),
      linear-gradient(to bottom, rgb(0 0 0 / 0.045) 1px, transparent 1px);
    background-size: 30px 30px;
  }
  /* La vue (canvas ou svg) remplit la zone ; étiquette et bench se posent par-dessus. */
  .viewport > :global(canvas),
  .viewport > :global(svg) {
    position: absolute;
    inset: 0;
  }
  /* Face / Côté, posé dans le canvas en haut à droite. */
  .view-side {
    position: absolute;
    top: 12px;
    right: 16px;
    padding: 2px;
    border-radius: 6px;
    background: var(--bg);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.06);
  }
  .envelope-label {
    position: absolute;
    top: 16px;
    left: 16px;
    margin: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    padding: 4px 8px;
    border-radius: 4px;
    background: rgb(255 255 255 / 0.85);
  }
  .envelope-label.pass {
    color: var(--pass);
  }
  .envelope-label.fail {
    color: var(--fail);
  }
  .envelope-label.check {
    color: var(--muted);
  }

  /* Bench de mouvements. */
  .bench {
    position: absolute;
    right: 16px;
    bottom: 16px;
    width: 272px;
    background: var(--bg);
    border-radius: 8px;
    box-shadow:
      0 1px 2px rgb(0 0 0 / 0.06),
      0 4px 16px rgb(0 0 0 / 0.06);
    padding: 12px 8px 8px;
  }
  .bench header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
  }
  .bench h3 {
    font-size: 13px;
    font-weight: 600;
  }
  .switch {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 11px;
    padding: 10px 8px 6px;
    cursor: pointer;
  }
  .switch input {
    appearance: none;
    width: 30px;
    height: 16px;
    border-radius: 999px;
    background: #cfcfcb;
    position: relative;
    margin: 0;
    cursor: pointer;
    transition: background 160ms var(--ease-out);
  }
  .switch input::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fff;
    transition: transform 160ms var(--ease-out);
  }
  .switch input:checked {
    background: var(--text);
  }
  .switch input:checked::after {
    transform: translateX(14px);
  }
  .bench ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .bench li button {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 8px;
    border-radius: 6px;
    text-align: left;
  }
  .bench li button:hover {
    background: var(--hover);
  }
  .bench li button.current {
    background: var(--selected);
  }
  .dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #c9c9c5;
    flex: none;
  }
  .current .dot {
    background: var(--text);
  }
  .calibre {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .calibre strong {
    font-weight: 400;
  }
  .current .calibre strong {
    font-weight: 600;
  }
  .calibre small {
    font-size: 10px;
    color: var(--muted);
  }
  .verdict {
    font-size: 10px;
    padding: 3px 7px;
    border-radius: 4px;
    white-space: nowrap;
  }
  .verdict.pass {
    color: var(--pass);
    background: var(--pass-bg);
  }
  .verdict.fail {
    color: var(--fail);
    background: var(--fail-bg);
  }
  .verdict.check {
    color: var(--muted);
    background: var(--field);
    border: 1px solid var(--line);
  }

  /* Propriétés. */
  .props-head h2 {
    font-size: 17px;
    font-weight: 400;
  }
  .props-head :global(.icon) {
    width: 16px;
    height: 16px;
  }
  .section {
    border-top: 1px solid var(--line);
    padding: 12px 16px 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .section h3 {
    font-size: 12px;
    font-weight: 600;
    margin-bottom: 6px;
  }
  /* Champs compacts (24 px), variante Filled : fond, sans bordure hors focus et erreur. */
  .field {
    position: relative;
    display: flex;
    align-items: center;
    height: 24px;
    background: var(--field);
    border-radius: 4px;
    padding: 0 8px;
    border: 1px solid transparent;
  }
  .field:focus-within {
    border-color: #9a9a96;
  }
  .field.invalid {
    border-color: var(--fail);
  }
  .field-label {
    width: 45%;
    flex: none;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .field select,
  .field input {
    flex: 1;
    min-width: 0;
    height: 100%;
    border: 0;
    background: none;
    outline: none;
    font-size: 12px;
  }
  .field select {
    appearance: none;
    padding-right: 16px;
    cursor: pointer;
  }
  .field > :global(.icon-chevron) {
    position: absolute;
    right: 6px;
    pointer-events: none;
    color: #555;
  }
  .field.number .field-label {
    width: auto;
    color: var(--muted);
    padding-right: 8px;
  }
  .field.number input {
    text-align: right;
  }
  .pair {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 6px;
  }
  .pair .field {
    min-width: 0;
  }
  .field-error {
    margin: -2px 0 0;
    font-size: 10px;
    color: var(--fail);
  }
  .notes {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 11px;
    line-height: 1.35;
  }
  .notes li {
    display: flex;
    gap: 6px;
    align-items: flex-start;
  }
  .notes li.pass :global(.icon) {
    color: var(--pass);
  }
  .notes li.fail :global(.icon) {
    color: var(--fail);
  }
  .notes li.warn :global(.icon) {
    color: var(--warn);
  }
  .hint-text {
    margin: 0 0 4px;
    font-size: 11px;
    color: var(--muted);
    line-height: 1.35;
  }
  .field-switch {
    justify-content: space-between;
    padding: 4px 0;
    font-size: 12px;
  }
  .text-button {
    align-self: flex-start;
    font-size: 12px;
    text-decoration: underline;
    text-underline-offset: 2px;
    color: var(--text);
    margin-top: 4px;
  }
  .empty {
    color: var(--muted);
    font-size: 12px;
    padding: 16px;
    margin: 0;
  }

  @media (max-width: 900px) {
    .advanced {
      grid-template-columns: 200px minmax(0, 1fr);
    }
    .right {
      display: none;
    }
  }
</style>
