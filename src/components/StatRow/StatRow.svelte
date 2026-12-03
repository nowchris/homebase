<script lang="ts">
  /*
    how i'd build this: one row of the snow report. the props are the whole
    contract: whatever the monthly summary says, this renders. it never calls
    an api itself, so every number on screen traces back to a summary row.

    from scratch you'd write a function that takes these values and returns
    html. a svelte component is that function, plus reactivity: change a prop
    and only the parts that use it re-render.

    layout, top to bottom: label + note | "% of my busiest month",
    then the big stat, then the bar with its marker at the end.
    the size of the big stat is set by the parent list (see StatList.svelte);
    its width and weight come from `percent`, and bounce.ts animates it in.
  */
  import { onMount } from 'svelte';
  import type { StatKey } from '../../stats';
  import { bounceIn, paint } from '../../lib/motion/bounce';
  import { icons } from './icons';
  import './StatRow.css';

  interface Props {
    stat: StatKey;
    label: string;
    unit: readonly [string, string];
    value?: number;       // the month's number; undefined until data exists
    percent?: number;     // value as a share of the busiest month, 0 to 100
    note?: string;        // e.g. "streamed on stats.fm"
    status?: 'ready' | 'empty' | 'approx';  // 'state' would clash with svelte's $state rune
    order?: number;       // position in the list, staggers the first bounce
  }

  let { stat, label, unit, value, percent = 0, note = '', status = 'empty', order = 0 }: Props = $props();

  const hasData = $derived(status !== 'empty' && value !== undefined);
  const amount = $derived(hasData ? `${value!.toLocaleString('en-US')} ${value === 1 ? unit[0] : unit[1]}` : 'no data yet');

  // a quiet month reads narrow and light, a busy one wide and heavy
  const shape = $derived({
    stretch: hasData ? 50 + percent : 80,
    weight: hasData ? 350 + 5.5 * percent : 300,
  });

  let valueEl: HTMLElement;
  let barEl: HTMLElement;
  let markerEl: HTMLElement | undefined = $state();

  onMount(() => {
    paint(valueEl, shape);
    if (!hasData) return;
    return bounceIn({ value: valueEl, bar: barEl, marker: markerEl }, shape, order * 0.08);
  });
</script>

<li class="stat-row" data-stat={stat} data-status={status}>
  <div class="stat-row__meta">
    <span>
      <span class="stat-row__label">{label}</span>
      {#if note}<span class="stat-row__note">{note}</span>{/if}
      {#if status === 'approx'}<span class="stat-row__flag">approximate</span>{/if}
    </span>
    {#if hasData}
      <span class="stat-row__percent">{Math.round(percent)}% of my busiest month</span>
    {/if}
  </div>

  <span class="stat-row__value" bind:this={valueEl}>{amount}</span>

  <div class="stat-row__track" aria-hidden="true">
    <span class="stat-row__bar" style:width="{hasData ? percent : 0}%" bind:this={barEl}></span>
    {#if hasData}
      <!-- the highlight card opens from here in phase 4 -->
      <span class="stat-row__marker" style:left="{percent}%" bind:this={markerEl}>
        <svg viewBox="0 0 24 24" width="16" height="16"><path d={icons[stat]} /></svg>
      </span>
    {/if}
  </div>
</li>
