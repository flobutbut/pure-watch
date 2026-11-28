<script lang="ts">
  /**
   * Dessin de la piste des minutes : longueur et épaisseur (ou taille des points) de chaque
   * groupe de graduations, puis position de la piste. Section « Dessin » de son panneau.
   */
  import {
    chapterMarkDetails,
    chapterMarkGroups,
    CHAPTER_DOT_SIZE_RANGE,
    CHAPTER_TICK_WIDTH_RANGE,
    type ChapterMarkDetails,
    type ChapterMarkGroup,
    type ChapterRingDetails,
    type WatchDetails,
  } from '../../core/config/details';
  import { chapterMarkSpan, chapterTrackPosition } from '../../core/config/chapter-ring';
  import type { WatchConfig } from '../../core/config/types';
  import { SCALE_LABELS } from './scale-labels';
  import { t, i18n } from '../i18n.svelte';
  import DetailRange from './DetailRange.svelte';
  import RangeField from '../kit/RangeField.svelte';
  let {
    config,
    onchange,
  }: {
    config: WatchConfig;
    onchange: (details: WatchDetails) => void;
  } = $props();
  const m = $derived(SCALE_LABELS[i18n.locale]);
  const style = $derived(config.dial.chapterRing);
  const details = $derived(config.details ?? {});
  const track = $derived(details.chapterRing ?? {});
  const position = $derived(chapterTrackPosition(style, track));
  const percentage = $derived(
    new Intl.NumberFormat(i18n.locale, { style: 'percent', maximumFractionDigits: 1 }),
  );
  function patch(patch: Partial<ChapterRingDetails>) {
    onchange({ ...details, chapterRing: { ...track, ...patch } });
  }
  function patchMark(group: ChapterMarkGroup, mark: ChapterMarkDetails) {
    patch({ [group]: { ...track[group], ...mark } });
  }
</script>

{#if style !== 'none'}
  <div class="chapter-marks">
    {#each chapterMarkGroups(style) as group (group)}
      {@const labels = m.marks[group]}
      {@const mark = chapterMarkDetails(track, group)}
      {@const span = chapterMarkSpan(style, group, mark)}
      <fieldset class="mark-settings">
        <legend>{labels.name}</legend>
        {#if style === 'dots'}
          <DetailRange
            label={t().colors.dotSize}
            ariaLabel={labels.dotSize}
            value={mark.dotSize ?? 1}
            {...CHAPTER_DOT_SIZE_RANGE}
            onchange={(dotSize) => patchMark(group, { dotSize })}
          />
        {:else}
          <RangeField
            label={m.markLength}
            ariaLabel={labels.length}
            value={span}
            display={percentage.format(span)}
            min={0}
            max={1}
            step={0.001}
            compact
            onchange={(span) => patchMark(group, { span })}
          />
          <DetailRange
            label={m.markWidth}
            ariaLabel={labels.lineWidth}
            value={mark.lineWidth ?? 1}
            {...CHAPTER_TICK_WIDTH_RANGE}
            onchange={(lineWidth) => patchMark(group, { lineWidth })}
          />
        {/if}
      </fieldset>
    {/each}
    <RangeField
      label={m.radius}
      value={position}
      display={percentage.format(position)}
      min={0}
      max={1}
      step={0.001}
      hint={m.positionHint}
      compact
      onchange={(position) => patch({ position })}
    />
  </div>
{/if}

<style>
  .chapter-marks {
    display: grid;
    gap: 18px;
    min-width: 0;
  }
  .mark-settings {
    display: grid;
    gap: 12px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .mark-settings legend {
    margin-bottom: 8px;
    padding: 0;
    font-size: var(--text-m);
    font-weight: 600;
  }
</style>
