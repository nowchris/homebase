<script lang="ts">
  /*
    how i'd build this: one row of the snow report. the props are the whole
    contract: whatever the season's summary says, this renders. it never
    calls an api itself, so every number on screen traces back to D1.

    from scratch you'd write a function that takes these values and returns
    html. a svelte component is that function, plus reactivity: change a prop
    and only the parts that use it re-render.

    layout, top to bottom: label + note | "% of my busiest season",
    then the big stat (with a "+N" when it grew since yesterday), then the
    bar. the marker at the end of the bar opens the highlight card.
    the size of the big stat is set by the parent list (see StatList.svelte);
    its width and weight come from `percent`, bounce.ts animates it in and
    tick.ts counts it up.
  */
  import { onMount } from 'svelte';
  import type { StatKey } from '../../stats';
  import type { Highlight } from '../../lib/summaries';
  import { bounceIn, paint } from '../../lib/motion/bounce';
  import { tickUp } from '../../lib/motion/tick';
  import { icons } from './icons';
  import './StatRow.css';

  interface Props {
    stat: StatKey;
    label: string;
    unit: readonly [string, string];
    value?: number;       // the season's number; undefined until data exists
    percent?: number;     // value as a share of the busiest season, 0 to 100
    note?: string;        // e.g. "Krillion"
    status?: 'ready' | 'empty' | 'approx';  // 'state' would clash with svelte's $state rune
    delta?: number | null;          // growth since yesterday's total
    highlight?: Highlight | null;   // what the marker's card shows
    order?: number;       // position in the list, staggers the first bounce
  }

  let { stat, label, unit, value, percent = 0, note = '', status = 'empty', delta = null, highlight = null, order = 0 }: Props = $props();

  const hasData = $derived(status !== 'empty' && value !== undefined);
  const grew = $derived(hasData && delta !== null && delta > 0);
  // the number on screen; tick.ts walks it up from yesterday's total
  let shown = $state(value ?? 0);
  const unitWord = $derived(shown === 1 ? unit[0] : unit[1]);

  // a quiet season reads narrow and light, a busy one wide and heavy
  const shape = $derived({
    stretch: hasData ? 50 + percent : 80,
    weight: hasData ? 350 + 5.5 * percent : 300,
  });

  // the card sits to the right of the marker in the first half of the bar,
  // to its left in the second half, so it never runs off the edge
  const cardSide = $derived(percent > 50 ? 'left' : 'right');
  const cardId = `highlight-${stat}`;

  let valueEl: HTMLElement;
  let popEl: HTMLElement | undefined = $state();
  let barEl: HTMLElement;
  let markerEl: HTMLElement | undefined = $state();
  let open = $state(false);
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  let openedByHover = false;

  // hover opens it on a mouse; taps and keyboard use the button itself
  const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hoverOpen = () => {
    if (!finePointer()) return;
    clearTimeout(hoverTimer);
    if (!open) openedByHover = true;
    open = true;
  };
  const hoverClose = () => {
    if (!finePointer()) return;
    hoverTimer = setTimeout(() => {
      open = false;
      openedByHover = false;
    }, 150);
  };
  // a click right after hover opened the card keeps it open instead of closing it
  const toggle = () => {
    open = openedByHover ? true : !open;
    openedByHover = false;
  };

  onMount(() => {
    paint(valueEl, shape);
    if (!hasData) return;
    const delay = order * 0.08;
    const stopBounce = bounceIn({ value: valueEl, bar: barEl, marker: markerEl }, shape, delay);
    const stopTick = grew && popEl ? tickUp(valueEl, (n) => (shown = n), popEl, value! - delta!, value!, delay + 0.6) : undefined;

    // a tap anywhere else, or escape, closes the card
    const onDoc = (e: Event) => {
      if (open && !(e.target as Element).closest(`[data-stat="${stat}"] .stat-row__track`)) open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        open = false;
        markerEl?.focus();
      }
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);

    return () => {
      stopBounce?.();
      stopTick?.();
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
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
      <span class="stat-row__percent">{Math.round(percent)}% of my busiest season</span>
    {/if}
  </div>

  <div class="stat-row__figure">
    <span class="stat-row__value" bind:this={valueEl}>
      {#if hasData}
        {shown.toLocaleString('en-US')} {unitWord}
      {:else}
        no data yet
      {/if}
    </span>
    {#if grew}
      <span class="stat-row__pop" bind:this={popEl}>
        +{delta!.toLocaleString('en-US')}<span class="sr-only"> since yesterday</span>
      </span>
    {/if}
  </div>

  <div class="stat-row__track">
    <span class="stat-row__bar" style:width="{hasData ? percent : 0}%" bind:this={barEl} aria-hidden="true"></span>
    {#if hasData}
      <button
        type="button"
        class="stat-row__marker"
        style:left="{percent}%"
        bind:this={markerEl}
        aria-expanded={highlight ? open : undefined}
        aria-controls={highlight ? cardId : undefined}
        aria-label={highlight ? `${highlight.kicker}: ${highlight.title}` : label}
        disabled={!highlight}
        onclick={toggle}
        onmouseenter={hoverOpen}
        onmouseleave={hoverClose}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={icons[stat]} /></svg>
      </button>

      {#if highlight && open}
        <div
          id={cardId}
          class="stat-row__card"
          data-side={cardSide}
          style:--at="{percent}%"
          role="dialog"
          aria-label={highlight.kicker}
          onmouseenter={hoverOpen}
          onmouseleave={hoverClose}
        >
          <div class="stat-row__card-body">
            {#if highlight.image}
              <img class="stat-row__thumb" src={highlight.image} alt="" loading="lazy" />
            {:else}
              <span class="stat-row__thumb" aria-hidden="true"></span>
            {/if}
            <span class="stat-row__card-text">
              <span class="stat-row__kicker">{highlight.kicker}</span>
              <span class="stat-row__card-title">{highlight.title}</span>
              <span class="stat-row__card-sub"><strong>{highlight.sub}</strong>, {highlight.meta}</span>
            </span>
            <button type="button" class="stat-row__close" aria-label="Close" onclick={() => (open = false)}>
              <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" /></svg>
            </button>
          </div>
        </div>
      {/if}
    {/if}
  </div>
</li>
