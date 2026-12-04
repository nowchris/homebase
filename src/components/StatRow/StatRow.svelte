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
  import { live } from '../../lib/live.svelte';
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

  // the listened row's card shows what's playing right now, when something is
  const liveTrack = $derived(stat === 'listened' && live.now?.status === 'playing' ? live.now.track : null);
  const card = $derived<Highlight | null>(
    liveTrack
      ? {
          kicker: 'Listening now',
          title: liveTrack.name,
          sub: liveTrack.artists.slice(0, 3).join(', '),
          meta: liveTrack.album,
          image: liveTrack.image,
          url: liveTrack.url,
        }
      : highlight
  );
  const showMarker = $derived(hasData || liveTrack !== null);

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
  // once someone closes the live card, leave it closed until the song changes
  let closedFor = $state<string | null>(null);

  // open while a song plays; close again when it stops, if the song is what opened it
  let openedByLive = false;
  $effect(() => {
    if (liveTrack && closedFor !== liveTrack.name) {
      open = true;
      openedByLive = true;
    } else if (!liveTrack && openedByLive) {
      open = false;
      openedByLive = false;
    }
  });

  const close = () => {
    open = false;
    if (liveTrack) closedFor = liveTrack.name;
  };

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
    if (open && !openedByHover) close();
    else open = true;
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
      // the live card stays put; only a highlight card closes on a tap elsewhere
      if (open && !liveTrack && !(e.target as Element).closest(`[data-stat="${stat}"] .stat-row__track`)) open = false;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        close();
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

{#snippet cardBody(c: Highlight)}
  <div class="stat-row__card-body">
    {#if c.image}
      <img class="stat-row__thumb" src={c.image} alt="" loading="lazy" />
    {:else}
      <span class="stat-row__thumb" aria-hidden="true"></span>
    {/if}
    <span class="stat-row__card-text">
      <span class="stat-row__kicker">
        {#if c === card && liveTrack}<span class="stat-row__bars" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
        {c.kicker}
      </span>
      {#if c.url}
        <!-- the link stretches over the whole card, so anywhere on it opens it -->
        <a class="stat-row__card-title stat-row__card-link" href={c.url} target="_blank" rel="noopener">
          {c.title}
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14"><path d="M5.5 2.5H2.5v9h9v-3M8 2.5h3.5V6M11.5 2.5 6 8" /></svg>
          <span class="sr-only">(opens in a new tab)</span>
        </a>
      {:else}
        <span class="stat-row__card-title">{c.title}</span>
      {/if}
      <span class="stat-row__card-sub"><strong>{c.sub}</strong>{c.meta ? `, ${c.meta}` : ''}</span>
    </span>
    <button type="button" class="stat-row__close" aria-label="Close" onclick={close}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </div>
{/snippet}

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
    {#if showMarker}
      <button
        type="button"
        class="stat-row__marker"
        style:left="{percent}%"
        bind:this={markerEl}
        aria-expanded={card ? open : undefined}
        aria-controls={card ? cardId : undefined}
        aria-label={card ? `${card.kicker}: ${card.title}` : label}
        disabled={!card}
        onclick={toggle}
        onmouseenter={hoverOpen}
        onmouseleave={hoverClose}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={icons[stat]} /></svg>
      </button>

      <!-- highlight cards float above the marker; the live card sits below the bar instead (see further down) -->
      {#if card && open && !liveTrack}
        <div
          id={cardId}
          class="stat-row__card"
          data-side={cardSide}
          style:--at="{percent}%"
          role="dialog"
          aria-label={card.kicker}
          onmouseenter={hoverOpen}
          onmouseleave={hoverClose}
        >
          {@render cardBody(card)}
        </div>
      {/if}
    {/if}
  </div>

  <!--
    while a song plays the listened card stays open, so it sits in the
    page's flow under the bar instead of floating over the title above
  -->
  {#if card && open && liveTrack}
    <div id={cardId} class="stat-row__card stat-row__card--live" style:--at="{percent}%" role="region" aria-label={card.kicker} aria-live="polite">
      {@render cardBody(card)}
    </div>
  {/if}
</li>
