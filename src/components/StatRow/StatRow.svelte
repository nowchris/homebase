<script lang="ts">
  /*
    how i'd build this: one row of the snow report. the props are the whole
    contract: whatever the 60-day window says, this renders. it never
    calls an api itself, so every number on screen traces back to D1.

    from scratch you'd write a function that takes these values and returns
    html. a svelte component is that function, plus reactivity: change a prop
    and only the parts that use it re-render.

    layout, top to bottom: label + note | "+24% vs the 60 days before"
    (on phones that rides in the card as a pill instead), then the big
    stat (with a "+N" for the last 24 hours), then the bar. the marker at
    the end of the bar opens the highlight card. the size of the big stat
    is set by the parent list (see StatList.svelte); its width and weight
    come from `percent`, bounce.ts animates it in and tick.ts counts it up.
  */
  import { onMount, tick, untrack } from 'svelte';
  import type { StatKey } from '../../stats';
  import type { Highlight } from '../../lib/summaries';
  import { bounceIn, paint } from '../../lib/motion/bounce';
  import { prefersCalm, rand } from '../../lib/motion/calm';
  import { tickNow, tickUp } from '../../lib/motion/tick';
  import { duration } from '../../lib/format';
  import { live } from '../../lib/live.svelte';
  import type { LastSeen } from '../../lib/last-played';
  import { icons } from './icons';
  import './StatRow.css';

  interface Props {
    stat: StatKey;
    label: string;
    unit: readonly [string, string];
    value?: number;       // the last 60 days; undefined until data exists
    percent?: number;     // how full the bar is, 0 to 100 (the larger of the two windows is full)
    avgAt?: number | null;   // where my 60-day average falls on the same bar, 0 to 100
    tickLabel?: string;       // what the line is, shown when it's hovered: "60-day average: 12 films"
    compare?: string;         // "busier than usual", "running on empty", or "tracking since Dec 2"
    trend?: 'up' | 'down' | 'flat' | null;
    note?: string;        // e.g. "Krillion"
    status?: 'ready' | 'empty' | 'approx';  // 'state' would clash with svelte's $state rune
    delta?: number | null;          // the last 24 hours, popped as "+N"
    highlight?: Highlight | null;   // what the marker's card shows
    order?: number;       // position in the list, staggers the first bounce
    lastSeen?: LastSeen | null;     // played only: the last game steam saw me in
    trio?: Highlight[];             // solved only: three bubbles instead of one card
  }

  let {
    stat,
    label,
    unit,
    value,
    percent = 0,
    avgAt = null,
    tickLabel = '',
    compare = '',
    trend = null,
    note = '',
    status = 'empty',
    delta = null,
    highlight = null,
    order = 0,
    lastSeen = null,
    trio = [],
  }: Props = $props();

  // the pieces the script measures and animates
  let valueEl: HTMLElement;
  let barEl: HTMLElement;
  let markerEl: HTMLElement | undefined = $state();
  let popEl: HTMLElement | undefined = $state();
  let cardEl: HTMLElement | undefined = $state();
  let pillEl: HTMLElement | undefined = $state();
  let bubbleEls: HTMLElement[] = $state([]);

  // whether the marker's card (or the solved row's bubbles) is open
  let open = $state(false);

  // on phones the comparison leaves the row and rides in the card as a
  // pill (it's one line too many there), worded a little shorter
  const pill = $derived(compare.replace('vs the 60 days before', 'vs the 60 days prior'));

  const hasData = $derived(status !== 'empty' && value !== undefined);
  // the number's width and weight follow the bar, except with nothing to
  // compare against yet ("tracking since"), where it sits in the middle
  const strength = $derived(avgAt === null ? 50 : percent);
  const grew = $derived(hasData && delta !== null && delta > 0);
  // the props as the page rendered them. a row's numbers don't change after
  // load (live bumps come through the live store), so these start from it
  const initial = untrack(() => ({ value, delta, stat, grew: hasData && delta !== null && delta > 0 }));
  const firstGrowth = initial.grew ? initial.delta! : 0;
  // the number on screen; tick.ts walks it up from yesterday's total
  let shown = $state(initial.value ?? 0);
  // the floating "+N": what it says right now (yesterday's growth, then each live bump)
  let popText = $state(firstGrowth);
  // everything gained since yesterday, for screen readers, which don't see the float
  let gained = $state(firstGrowth);
  const unitWord = $derived(shown === 1 ? unit[0] : unit[1]);

  // a quiet stretch reads narrow and light, a busy one wide and heavy
  const shape = $derived({
    stretch: hasData ? 50 + strength : 80,
    weight: hasData ? 350 + 5.5 * strength : 300,
  });

  // the listened row's card shows what's playing right now, or the last song
  const liveTrack = $derived(stat === 'listened' && live.now?.status === 'playing' ? live.now.track : null);
  const lastSong = $derived(stat === 'listened' && live.now?.status === 'recent' ? live.now : null);
  // and the played row's card shows the game i'm in, when i'm in one
  const liveGame = $derived(stat === 'played' ? live.game : null);
  // a game that ended while the page was open beats steam's answer (and
  // covers games steam doesn't know, like tft)
  const seen = $derived(stat === 'played' ? (live.ended ?? lastSeen) : null);
  // minutes played so far, refreshed every 30 seconds while a game is on
  let clock = $state(Date.now());
  $effect(() => {
    if (!liveGame && !lastSong && !seen) return;
    const t = setInterval(() => (clock = Date.now()), 30_000);
    return () => clearInterval(t);
  });
  const playingFor = $derived(liveGame?.startedAt ? `for ${duration((clock - liveGame.startedAt) / 60_000)}` : '');
  const isLive = $derived(liveTrack !== null || liveGame !== null);

  function ago(iso: string, now: number) {
    const minutes = Math.round((now - Date.parse(iso)) / 60_000);
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (minutes < 60) return rtf.format(-Math.max(minutes, 1), 'minute');
    if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), 'hour');
    return rtf.format(-Math.round(minutes / 1440), 'day');
  }

  const card = $derived<Highlight | null>(
    liveGame
      ? {
          kicker: 'Playing now',
          title: liveGame.name,
          sub: liveGame.details ?? '',
          meta: playingFor,
          // most games give discord no art; if it's the window's most played
          // game, the highlight already has its steam header
          image: liveGame.image ?? (highlight?.title.toLowerCase() === liveGame.name.toLowerCase() ? highlight.image : null),
          url: null,
        }
      : liveTrack
      ? {
          kicker: 'Listening now',
          title: liveTrack.name,
          sub: liveTrack.artists.slice(0, 3).join(', '),
          meta: liveTrack.album,
          image: liveTrack.image,
          url: liveTrack.url,
        }
      : seen
      ? {
          kicker: 'Was seen playing',
          title: seen.name,
          sub: '',
          meta: ago(seen.at, clock),
          image: seen.image,
          url: seen.url,
        }
      : lastSong
      ? {
          kicker: `Last played ${ago(lastSong.endedAt, clock)}`,
          title: lastSong.track.name,
          sub: lastSong.track.artists.slice(0, 3).join(', '),
          meta: '',
          image: lastSong.track.image,
          url: lastSong.track.url,
        }
      : highlight
  );
  const showMarker = $derived(hasData || isLive);
  // a single eighth note, for the notes that fly out of the live dot (the listened icon is a pair)
  const single = 'M10 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M10 18V4l7 3';

  /*
    listened is the one stat that updates live: each time the now playing
    poll sees a song end, it adds one to live.heard, and the number counts
    up to match and the pill grows. it's for whoever's watching; a reload
    shows the real total again. it only happens while someone has the page
    open, because that's the only time it polls.
  */
  let target = initial.value ?? 0;
  // the "since yesterday" count-up hasn't played yet; until it does, it carries live updates too
  let ticked = !initial.grew;
  $effect(() => {
    const total = (value ?? 0) + live.heard;
    if (stat !== 'listened' || !hasData || total <= target) return;
    const added = total - target;
    gained += added;
    target = total;
    if (ticked) {
      const from = shown;
      popText = added;
      tick().then(() => tickNow((n) => (shown = n), popEl, from, total));
    } else {
      // the first count-up hasn't played yet: it'll carry this too, so its "+N" says the lot
      popText = gained;
    }
  });

  // the card sits to the right of the marker in the first half of the bar,
  // to its left in the second half, so it never runs off the edge
  const cardSide = $derived(percent > 50 ? 'left' : 'right');
  const cardId = `highlight-${initial.stat}`;

  /*
    the solved row's three bubbles: they fly out of the marker and settle
    around it on an arc, like moons, each tied back to it by a thin line.
    each starts close to the node and is nudged outward only as far as it
    takes not to cover the node, another bubble or (on phones) the pill
    under the node, so they hug it. the arc points wherever there's room:
    straight up mid-bar, up and to the left near the right end, up and
    right near the left end. sizes are measured when it opens, and every
    spot is kept on screen.
  */
  const NEAR = 70; // px: where each bubble starts, centre to centre with the node
  const SPREAD = 70; // degrees between neighbouring bubbles
  const GAP = 8; // px kept clear between bubbles, and around the node
  let spots: { x: number; y: number }[] = $state([]);

  async function placeBubbles() {
    await tick(); // the bubbles exist now, so their real sizes can be read
    if (!markerEl) return;
    const m = markerEl.getBoundingClientRect();
    const cx = m.left + m.width / 2;
    const nodeR = m.width / 2;
    const width = document.documentElement.clientWidth;
    const sizes = trio.map((_, i) => ({ w: bubbleEls[i]?.offsetWidth ?? 150, h: bubbleEls[i]?.offsetHeight ?? 80 }));
    // a bubble's centre x, kept 12px inside the screen
    const onScreen = (x: number, w: number) => Math.min(Math.max(cx + x - w / 2, 12), width - 12 - w) + w / 2 - cx;

    // mid-bar the arc points straight up; near an end it leans away from the
    // edge. "near" scales with the screen, so phones get the same arc
    const room = Math.min(260, width * 0.4);
    const aim = cx < room ? -20 : width - cx < room ? -160 : -90; // degrees, screen y points down
    const angles = trio.map((_, i) => ((aim + (i - (trio.length - 1) / 2) * SPREAD) * Math.PI) / 180);
    const radii = trio.map(() => NEAR);
    const boxOf = (i: number) => {
      const { w, h } = sizes[i];
      const x = onScreen(Math.cos(angles[i]) * radii[i], w);
      const y = Math.sin(angles[i]) * radii[i];
      return { x, y, l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 };
    };
    const overlaps = (a: ReturnType<typeof boxOf>, b: { l: number; r: number; t: number; b: number }) =>
      a.l < b.r + GAP && a.r > b.l - GAP && a.t < b.b + GAP && a.b > b.t - GAP;
    const node = { l: -nodeR, r: nodeR, t: -nodeR, b: nodeR };
    // on phones the comparison pill hangs under the node: keep clear of it too.
    // worked out from the css (left: --at, shifted back by --at of its width)
    // rather than measured, since it's mid-animation right now
    const pillW = pillEl?.offsetWidth ?? 0;
    const pillBox = pillW
      ? { l: -(percent / 100) * pillW, r: (1 - percent / 100) * pillW, t: nodeR + 9, b: nodeR + 9 + pillEl!.offsetHeight }
      : null;

    // start close, then nudge each bubble outward until it covers neither the node nor another bubble
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let i = 0; i < trio.length; i++) {
        const box = boxOf(i);
        const blocked =
          overlaps(box, node) || (pillBox && overlaps(box, pillBox)) || trio.some((_, j) => j < i && overlaps(box, boxOf(j)));
        if (blocked) {
          radii[i] += 4;
          moved = true;
        }
      }
      if (!moved) break;
    }
    spots = trio.map((_, i) => ({ x: boxOf(i).x, y: boxOf(i).y }));
  }

  $effect(() => {
    if (open && trio.length) untrack(placeBubbles);
  });

  /*
    the card's notch sits over the marker. css gets it right while the card
    can line up with the marker, but on a phone a mid-bar card is pushed
    sideways to stay on screen, and the notch would point beside the node.
    so once the card is open, measure where the marker really is from the
    card's left edge and put the notch there.
  */
  $effect(() => {
    if (!open || !cardEl || !markerEl) return;
    const card = cardEl, marker = markerEl;
    const place = () => {
      const m = marker.getBoundingClientRect();
      const track = (card.offsetParent as HTMLElement).getBoundingClientRect();
      const x = m.left + m.width / 2 - track.left - card.offsetLeft;
      card.style.setProperty('--notch-x', `${Math.min(Math.max(x, 18), card.offsetWidth - 18)}px`);
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  });

  // opening the listened card wakes the now playing poller if it went quiet
  $effect(() => {
    if (open && stat === 'listened') untrack(() => live.wake++);
  });
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  let openedByHover = false;

  const close = () => (open = false);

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

  /*
    notes: while a song plays, a new note leaves the dot every so often
    (a random gap, so it never settles into a pattern), each with its own
    direction, distance, spin, size and speed. a note removes itself when
    its flight ends, so there are only ever a handful in the DOM.
  */
  type Note = { id: number; dx: number; dy: number; tilt: number; dur: number; size: number; pair: boolean };
  let notes: Note[] = $state([]);
  let noteId = 0;

  $effect(() => {
    if (!liveTrack || prefersCalm()) return;
    let timer: ReturnType<typeof setTimeout>;
    const spawn = () => {
      // anywhere in the upper arc, from just below left to just below right
      const angle = rand(-200, 20) * (Math.PI / 180);
      const dist = rand(24, 50);
      notes.push({
        id: noteId++,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist),
        tilt: Math.round(rand(-40, 40)),
        dur: +rand(1.5, 2.6).toFixed(2),
        size: +rand(0.7, 1).toFixed(2),
        pair: Math.random() < 0.4,
      });
      timer = setTimeout(spawn, rand(280, 900));
    };
    // first note on the next tick, so the effect doesn't track the notes array it writes to
    timer = setTimeout(spawn, 0);
    return () => {
      clearTimeout(timer);
      notes = [];
    };
  });

  /*
    the ship: hops to a new spot around the dot, stops, fires two to four
    shots, then darts off again. every gap and distance is random, so it
    never settles into a loop. each shot is its own element flying along
    the angle it was fired from, so the ship can leave before it lands.
    a landed shot kicks the rim (the dot's ::before) with the web
    animations api, so every hit gets its own beat.
  */
  let ship = $state({ angle: 0, hop: 0 });
  type Shot = { id: number; angle: number };
  let shots: Shot[] = $state([]);
  let shotId = 0;

  function hit(id: number) {
    shots = shots.filter((x) => x.id !== id);
    markerEl?.animate(
      [
        { transform: 'scale(1)', borderWidth: '2px' },
        { transform: 'scale(1.2)', borderWidth: '2.75px', offset: 0.15 },
        { transform: 'scale(0.96)', borderWidth: '2px', offset: 0.4 },
        { transform: 'scale(1.03)', offset: 0.65 },
        { transform: 'scale(1)' },
      ],
      { duration: 380, pseudoElement: '::before' }
    );
  }

  $effect(() => {
    if (!liveGame || prefersCalm()) return;
    let timer: ReturnType<typeof setTimeout>;
    const later = (ms: number, fn: () => void) => (timer = setTimeout(fn, ms));

    const fire = (left: number) => {
      shots.push({ id: shotId++, angle: ship.angle });
      if (left > 1) later(rand(220, 420), () => fire(left - 1));
      else later(rand(350, 900), move);
    };
    const move = () => {
      // either way round, a short hop or most of the way
      const turn = rand(45, 160) * (Math.random() < 0.5 ? -1 : 1);
      const hop = Math.round(Math.abs(turn) * 2.6); // quick: ~120–420ms
      ship = { angle: ship.angle + turn, hop };
      later(hop + 80, () => fire(Math.floor(rand(2, 5))));
    };
    later(0, move);
    return () => {
      clearTimeout(timer);
      shots = [];
    };
  });

  onMount(() => {
    paint(valueEl, shape);
    if (!hasData) return;
    const delay = order * 0.08;
    const stopBounce = bounceIn({ value: valueEl, bar: barEl, marker: markerEl }, shape, delay);
    const stopTick = grew && popEl
      ? tickUp(valueEl, (n) => (shown = n), popEl, value! - delta!, () => target, delay + 0.6, () => (ticked = true))
      : undefined;

    // a tap anywhere else, or escape, closes the card
    const onDoc = (e: Event) => {
      if (open && !(e.target as Element).closest(`[data-stat="${stat}"] .stat-row__track`)) open = false;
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
    {/if}
    <span class="stat-row__card-text">
      {#if c.kicker}
        <span class="stat-row__kicker">
          {#if c === card && liveTrack}<span class="stat-row__bars" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
          {c.kicker}
        </span>
      {/if}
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
      <span class="stat-row__card-sub">{#if c.sub}<strong>{c.sub}</strong>{/if}{c.sub && c.meta ? ', ' : ''}{c.meta}</span>
      {#if c === card && pill}<span class="stat-row__pill" data-trend={trend}>{pill}</span>{/if}
    </span>
    <button type="button" class="stat-row__close" aria-label="Close" onclick={close}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </div>
{/snippet}

<li class="stat-row" data-stat={stat} data-status={status} data-pill={hasData && compare && (card || trio.length) ? '' : undefined}>
  <div class="stat-row__meta">
    <span>
      <span class="stat-row__label">{label}</span>
      {#if note}<span class="stat-row__note">{note}</span>{/if}
      {#if status === 'approx'}<span class="stat-row__flag">approximate</span>{/if}
    </span>
    {#if hasData}
      <span class="stat-row__percent" data-trend={trend}>{compare}</span>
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
    {#if hasData}
      <!-- floats up and fades as the number counts; hidden until then -->
      <span class="stat-row__pop" bind:this={popEl} aria-hidden="true">
        <svg class="stat-row__plus" viewBox="0 0 10 10"><path d="M5 1.5v7M1.5 5h7" /></svg>
        {popText.toLocaleString('en-US')}
      </span>
      {#if gained > 0}<span class="sr-only">, {gained.toLocaleString('en-US')} in the last day</span>{/if}
    {/if}
  </div>

  <div class="stat-row__track">
    <span class="stat-row__bar" style:width="{hasData ? percent : 0}%" bind:this={barEl} aria-hidden="true"></span>
    {#if hasData && avgAt !== null}
      <!-- my 60-day average: past it is above, short of it is below.
           hovering it says so -->
      <span class="stat-row__tick" style:left="{avgAt}%" style:--at={avgAt} data-label={tickLabel || undefined} aria-hidden="true"></span>
    {/if}
    {#if showMarker}
      <button
        type="button"
        class="stat-row__marker"
        class:is-live={isLive}
        style:left="{percent}%"
        bind:this={markerEl}
        aria-expanded={card ? open : undefined}
        aria-controls={card ? cardId : undefined}
        aria-label={card ? [card.kicker, card.title].filter(Boolean).join(': ') : label}
        disabled={!card}
        onclick={toggle}
        onmouseenter={hoverOpen}
        onmouseleave={hoverClose}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d={icons[stat]} /></svg>
        {#if liveTrack}
          <!-- while a song plays: the dot thumps like a bass beat and notes fly out of it -->
          <span class="stat-row__notes" aria-hidden="true">
            {#each notes as n (n.id)}
              <svg
                viewBox="0 0 24 24"
                style="--dx: {n.dx}px; --dy: {n.dy}px; --tilt: {n.tilt}deg; --dur: {n.dur}s; --size: {n.size}rem"
                onanimationend={() => (notes = notes.filter((x) => x.id !== n.id))}
              ><path d={n.pair ? icons.listened : single} /></svg>
            {/each}
          </span>
        {/if}
        {#if liveGame}
          <!-- while i'm in a game: a little asteroids ship hops around the dot and shoots it; each hit kicks the rim -->
          <span class="stat-row__orbit" style="--angle: {ship.angle}deg; --hop: {ship.hop}ms" aria-hidden="true">
            <svg class="stat-row__ship" viewBox="0 0 24 24"><path d="M12 3 20 21 12 16 4 21Z" /></svg>
          </span>
          {#each shots as shot (shot.id)}
            <span class="stat-row__lane" style="--angle: {shot.angle}deg" aria-hidden="true">
              <span class="stat-row__shot" onanimationend={() => hit(shot.id)}></span>
            </span>
          {/each}
        {/if}
      </button>

      {#if trio.length && open}
        <div id={cardId} class="stat-row__trio" style:--at="{percent}%" role="dialog" aria-label="Latest puzzles">
          {#if pill}<span class="stat-row__pill stat-row__pill--under" data-trend={trend} bind:this={pillEl}>{pill}</span>{/if}
          <!-- the tethers: a line from the node to each bubble, drawn as they fly out -->
          <svg class="stat-row__tethers" aria-hidden="true">
            {#each spots as spot, i (i)}
              <line x1="0" y1="0" x2={spot.x} y2={spot.y} style:--delay="{i * 45}ms" />
            {/each}
          </svg>
          {#each trio as bubble, i (bubble.kicker)}
            <div
              class="stat-row__bubble"
              bind:this={bubbleEls[i]}
              style:--x="{spots[i]?.x ?? 0}px"
              style:--y="{spots[i]?.y ?? 0}px"
              style:--delay="{i * 45}ms"
              role="group"
              aria-label={bubble.kicker}
              onmouseenter={hoverOpen}
              onmouseleave={hoverClose}
            >
              <span class="stat-row__kicker">{bubble.kicker}</span>
              {#if bubble.url}
                <a class="stat-row__bubble-title stat-row__card-link" href={bubble.url} target="_blank" rel="noopener">
                  {bubble.title}<span class="sr-only"> (opens in a new tab)</span>
                </a>
              {:else}
                <span class="stat-row__bubble-title">{bubble.title}</span>
              {/if}
              <span class="stat-row__card-sub"><strong>{bubble.sub}</strong>{bubble.meta ? `, ${bubble.meta}` : ''}</span>
            </div>
          {/each}
        </div>
      {:else if card && open}
        <div
          id={cardId}
          class="stat-row__card"
          tabindex="-1"
          bind:this={cardEl}
          data-side={cardSide}
          style:--at="{percent}%"
          role="dialog"
          aria-label={card.kicker || card.title}
          onmouseenter={hoverOpen}
          onmouseleave={hoverClose}
        >
          {@render cardBody(card)}
        </div>
      {/if}
    {/if}
  </div>
</li>
