/**
 * Arborescence du mode avancé : les éléments de la montre, tirés de la configuration en
 * cours. Chaque élément sait quelles lignes du catalogue le règlent (panneau de droite) et
 * quels calques 3D il occupe (les autres passent en transparence quand il est sélectionné).
 */
import type { Catalog, RowDef, RowId } from '../core/catalog/types';
import { variantIndexFromConfig } from '../core/nav/selection';
import { visibleRows } from '../core/rules/visibility';
import type { WatchConfig } from '../core/config/types';
import { MOVEMENTS } from '../core/movement/movements';
import { formatNumber } from '../core/i18n/locale';
import type { Layer } from '../render3d/watch';

export type NodeId =
  | 'watch'
  | 'case'
  | 'lugs'
  | 'bezel'
  | 'crown'
  | 'crystal'
  | 'dial'
  | 'rehaut'
  | 'chapter-ring'
  | 'indices'
  | 'complications'
  | 'hands'
  | 'hour-minute'
  | 'seconds'
  | 'movement'
  | 'strap';

export type NodeIcon = 'watch' | 'circle' | 'arc' | 'square' | 'hand' | 'movement';

export interface TreeNode {
  id: NodeId;
  label: string;
  /** Valeur principale, en gris à droite de la ligne. */
  detail: string;
  icon: NodeIcon;
  /** Lignes du catalogue réglées dans le panneau de droite (celles visibles seulement). */
  rows: RowDef[];
  /** Calques 3D de l'élément ; vide : rien n'est mis en avant (le mouvement n'a que son enveloppe). */
  layers: readonly Layer[];
  children: TreeNode[];
}

interface Spec {
  id: NodeId;
  label: string;
  icon: NodeIcon;
  rows: readonly RowId[];
  layers: readonly Layer[];
  /** Ligne dont la valeur sert de détail ; à défaut la première de `rows`. */
  detailRow?: RowId;
  children?: readonly Spec[];
}

const SPECS: Spec = {
  id: 'watch',
  label: 'Montre',
  icon: 'watch',
  rows: [],
  layers: [],
  children: [
    {
      id: 'case',
      label: 'Boîtier',
      icon: 'circle',
      rows: ['case-shape', 'case-size', 'case-material', 'case-finish', 'case-treatment'],
      layers: ['case', 'lugs'],
      children: [{ id: 'lugs', label: 'Cornes', icon: 'arc', rows: [], layers: ['lugs'] }],
    },
    {
      id: 'bezel',
      label: 'Lunette',
      icon: 'circle',
      rows: ['bezel', 'bezel-scale', 'fixed-bezel-scale'],
      layers: ['case'],
    },
    {
      id: 'crown',
      label: 'Couronne',
      icon: 'square',
      rows: ['crown', 'crown-position'],
      layers: ['crown'],
    },
    { id: 'crystal', label: 'Verre', icon: 'circle', rows: ['crystal'], layers: ['crystal'] },
    {
      id: 'dial',
      label: 'Cadran',
      icon: 'circle',
      rows: ['dial-shape', 'dial-size', 'dial-material', 'dial-texture', 'dial-color', 'dial-ring'],
      layers: ['dial', 'print'],
      detailRow: 'dial-texture',
      children: [
        {
          id: 'rehaut',
          label: 'Réhaut',
          icon: 'circle',
          rows: ['rehaut', 'rehaut-scale'],
          layers: ['rehaut'],
        },
        {
          id: 'chapter-ring',
          label: 'Piste minutes',
          icon: 'circle',
          rows: ['chapter-ring'],
          layers: ['print'],
        },
        {
          id: 'indices',
          label: 'Index',
          icon: 'square',
          rows: ['indices', 'numerals', 'numeral-font'],
          layers: ['indices', 'print'],
        },
        {
          id: 'complications',
          label: 'Complications',
          icon: 'square',
          rows: [
            'date',
            'date-window',
            'date-disc',
            'date-loupe',
            'small-seconds',
            'small-seconds-style',
            'power-reserve',
            'power-reserve-style',
            'chronograph',
            'chronograph-counters',
            'chronograph-pushers',
          ],
          layers: ['dial', 'print'],
        },
      ],
    },
    {
      id: 'hands',
      label: 'Aiguilles',
      icon: 'hand',
      rows: ['hands'],
      layers: ['hands', 'seconds'],
      children: [
        { id: 'hour-minute', label: 'Heures · minutes', icon: 'hand', rows: [], layers: ['hands'] },
        {
          id: 'seconds',
          label: 'Trotteuse',
          icon: 'hand',
          rows: ['seconds', 'seconds-color'],
          layers: ['seconds'],
        },
      ],
    },
    { id: 'movement', label: 'Mouvement', icon: 'movement', rows: [], layers: [] },
    { id: 'strap', label: 'Bracelet', icon: 'square', rows: ['strap'], layers: ['strap'] },
  ],
};

const LUGS: Record<string, string> = {
  straight: 'droites',
  curved: 'courbes',
  pointed: 'pointues',
  faceted: 'facettées',
  teardrop: 'en goutte',
  drilled: 'percées',
  integrated: 'intégrées',
  none: 'sans cornes',
};

/** Nom de la variante portée par la montre pour cette ligne. */
export function rowValueName(row: RowDef, config: WatchConfig): string {
  return row.variants[variantIndexFromConfig(row, config)]?.i18n.name ?? '';
}

const mm = (value: number) => `${formatNumber(value, 'fr', 1)} mm`;

function detailOf(spec: Spec, config: WatchConfig, byId: Map<string, RowDef>): string {
  const name = (id: RowId) => {
    const row = byId.get(id);
    return row ? rowValueName(row, config) : '';
  };
  switch (spec.id) {
    case 'watch':
      return config.dial.text.brand.trim() || 'Épure';
    case 'case':
      return `${config.case.outline && config.case.shape.startsWith('outline-') ? 'Dessiné' : name('case-shape')} · ${mm(config.case.diameterMm)}`;
    case 'lugs':
      return config.case.lugs === 'none'
        ? LUGS.none!
        : `×4 · ${LUGS[config.case.lugs] ?? config.case.lugs}`;
    case 'movement':
      return MOVEMENTS[config.movement]?.name ?? config.movement;
    case 'hour-minute':
      return name('hands');
    case 'complications': {
      const count = config.complications.length;
      return count ? `${count}` : 'aucune';
    }
    default:
      return name(spec.detailRow ?? spec.rows[0]!);
  }
}

/** L'arborescence de la montre, avec les lignes du catalogue visibles pour cette configuration. */
export function buildTree(catalog: Catalog, config: WatchConfig): TreeNode {
  const visible = visibleRows(catalog.rows, config);
  const byId = new Map(visible.map((row) => [row.id, row]));
  const all = new Map(catalog.rows.map((row) => [row.id, row]));
  const make = (spec: Spec): TreeNode => ({
    id: spec.id,
    label: spec.label,
    detail: detailOf(spec, config, all),
    icon: spec.icon,
    rows: spec.rows.flatMap((id) => byId.get(id) ?? []),
    layers: spec.layers,
    children: (spec.children ?? []).map(make),
  });
  return make(SPECS);
}

/** Les éléments à plat, dans l'ordre de l'arborescence. */
export function flatten(node: TreeNode): TreeNode[] {
  return [node, ...node.children.flatMap(flatten)];
}

export function findNode(root: TreeNode, id: NodeId): TreeNode | undefined {
  return flatten(root).find((node) => node.id === id);
}
