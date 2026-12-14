/**
 * Mode avancé (advanced.html) : la montre en cours du configurateur arrive par le lien
 * (#v1…), comme pour le rendu studio, et y repart par le bouton de retour.
 */
import { mount } from 'svelte';
import '../app.css';
import rawCatalog from '../data/catalog.json';
import { parseCatalog } from '../core/catalog/load';
import { readConfigUrl } from '../core/config/url';
import AdvancedMode from './AdvancedMode.svelte';

const catalog = parseCatalog(rawCatalog);
const { config } = readConfigUrl(new URL(location.href), catalog);

mount(AdvancedMode, { target: document.getElementById('app')!, props: { catalog, config } });
