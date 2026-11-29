<script lang="ts" module>
  import { getContext, setContext } from 'svelte';

  const GROUP = Symbol('setting-group');

  /** La ligne ouverte d'un groupe : ouvrir une ligne referme la précédente. */
  export class OpenRow {
    current = $state<string | null>(null);
  }

  /**
   * Groupe de lignes du composant courant (`SettingGroup`), ou celui d'un parent : un panneau
   * qui en fournit un (`provideSettingGroup` dans son script) n'a qu'une ligne ouverte à la
   * fois, quels que soient les sous-composants qui posent ses lignes.
   */
  export function provideSettingGroup(): OpenRow {
    return getContext<OpenRow | undefined>(GROUP) ?? setContext(GROUP, new OpenRow());
  }

  function settingGroup(): OpenRow | undefined {
    return getContext<OpenRow | undefined>(GROUP);
  }
</script>

<script lang="ts">
  /**
   * Ligne de réglage du design system (documentation/design-system.md) :
   * - au repos, une ligne : libellé, pastille facultative, valeur active, chevron ;
   * - ouverte, l'éditeur de ce réglage juste en dessous ;
   * - sans éditeur, une ligne fixe qui affiche seulement la valeur ;
   * - dépliée (`fold={false}`) : le libellé, puis l'éditeur toujours visible, pour un réglage
   *   léger (choix court, curseur seul, nuancier) qui ne mérite pas d'être replié.
   * Dans un `SettingGroup`, une seule ligne repliable est ouverte à la fois.
   */
  import type { Snippet } from 'svelte';

  let {
    label,
    value,
    swatch,
    metal = false,
    fold = true,
    linked = false,
    children,
  }: {
    label: string;
    /** Valeur active, telle que l'utilisateur la lit : « Encre du cadran », « Rouge ». Une
     * ligne dépliée l'omet quand son éditeur la montre déjà (commande segmentée). */
    value?: string;
    /** Teinte rendue, montrée en pastille avant la valeur. */
    swatch?: string;
    /** Pastille à reflet métallique. */
    metal?: boolean;
    /** Repliable (par défaut) ; `false` affiche l'éditeur en permanence sous le libellé. */
    fold?: boolean;
    /** Commande la ligne suivante (une matière et sa teinte) : pas de séparateur entre elles. */
    linked?: boolean;
    /** Éditeur du réglage ; absent, la ligne est fixe. */
    children?: Snippet;
  } = $props();
  const id = $props.id();
  const group = settingGroup();
  let alone = $state(false);
  const open = $derived(group ? group.current === id : alone);
  function toggle() {
    if (group) group.current = open ? null : id;
    else alone = !alone;
  }
</script>

<div class={['setting-row', { open, linked, unfolded: children && !fold }]}>
  {#if children && !fold}
    <div class="head fixed">
      <span class="label">{label}</span>
      {#if value}
        <span class="value">
          {#if swatch}<span class={['dot', { metal }]} style:--swatch={swatch}></span>{/if}
          <span class="text">{value}</span>
        </span>
      {/if}
    </div>
    <div class="editor" role="group" aria-label={label}>
      {@render children()}
    </div>
  {:else if children}
    <button
      type="button"
      class="head"
      aria-expanded={open}
      aria-controls={`${id}-editor`}
      onclick={toggle}
    >
      <span class="label">{label}</span>
      <span class="value">
        {#if swatch}<span class={['dot', { metal }]} style:--swatch={swatch}></span>{/if}
        <span class="text">{value}</span>
        <span class="chevron" aria-hidden="true"></span>
      </span>
    </button>
    {#if open}
      <div class="editor" id={`${id}-editor`} role="group" aria-label={label}>
        {@render children()}
      </div>
    {/if}
  {:else}
    <div class="head fixed">
      <span class="label">{label}</span>
      <span class="value">
        {#if swatch}<span class={['dot', { metal }]} style:--swatch={swatch}></span>{/if}
        <span class="text">{value}</span>
      </span>
    </div>
  {/if}
</div>

<style>
  @layer kit {
    .setting-row {
      min-width: 0;
      border-bottom: 1px solid color-mix(in srgb, currentColor 16%, transparent);
    }
    .head {
      width: 100%;
      min-height: calc(var(--control-height) + 6px);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: var(--text-m);
      text-align: left;
    }
    button.head {
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .label {
      font-weight: 600;
    }
    .value {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 7px;
      min-width: 0;
      color: var(--ink-soft);
      text-align: right;
    }
    .text {
      overflow-wrap: anywhere;
    }
    button.head:hover .value,
    .open .value {
      color: inherit;
    }
    .chevron {
      flex: none;
      width: 7px;
      height: 7px;
      margin: -4px 3px 0 3px;
      border: solid currentColor;
      border-width: 0 1.5px 1.5px 0;
      rotate: 45deg;
      transition: rotate 160ms;
    }
    .open .chevron {
      rotate: 225deg;
      margin-top: 4px;
    }
    .editor {
      display: grid;
      gap: 14px;
      min-width: 0;
      padding: 4px 0 18px;
    }
    .unfolded .head {
      min-height: 0;
      padding: 14px 0 8px;
    }
    .unfolded .editor {
      padding: 0 0 14px;
    }
    .setting-row.linked {
      border-bottom-color: transparent;
    }
    .unfolded.linked .editor {
      padding-bottom: 2px;
    }
    @media (prefers-reduced-motion: reduce) {
      .chevron {
        transition: none;
      }
    }
  }
</style>
