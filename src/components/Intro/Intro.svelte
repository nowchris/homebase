<!--
  how i'd build this: the site opens with one sentence made of live data.
  the server hands over what it knows at render time (the last song, the
  last steam game, the newest rated film, the next video), and the shared
  live store takes over in the browser: the now playing poll swaps in the
  current song, and lanyard's socket says when i'm in a game. svelte
  re-renders the sentence whenever any of it changes.

  each fact is a link in its stat's color, so the sentence reads like a
  legend for the rows below it. while something is playing right now,
  that word beats like the live markers do.

  from scratch: the same sentence built with template strings and
  innerHTML, re-run whenever the poll or the socket brings something new.
-->
<script lang="ts">
  import type { NowPlaying, Track } from '../../lib/now-playing';
  import type { LastSeen } from '../../lib/last-played';
  import type { NextVideo, RatedFilm } from '../../lib/intro';
  import { live } from '../../lib/live.svelte';
  import { duration } from '../../lib/format';
  import './Intro.css';

  interface Props {
    initialNow: NowPlaying | null; // the server's answer, until the first poll
    lastSeen: LastSeen | null;     // newest steam game
    film: RatedFilm | null;
    video: NextVideo | null;
  }
  let { initialNow, lastSeen, film, video }: Props = $props();

  // song titles carry credits that make the sentence run long:
  // "Last Dance (Prod. GroovyRoom)" → "Last Dance". the link keeps the full title.
  const CREDITS = /\s*[([](?:prod\.?|feat\.?|ft\.?|with)\s[^)\]]*[)\]]|\s+-\s+(?:\d{4}\s+)?remaster(?:ed)?.*$/gi;
  const tidy = (title: string) => title.replace(CREDITS, '').trim() || title;

  /*
    keep each fact whole on one line when it fits, and let it wrap like
    normal words when it's wider than the sentence itself (a long title on
    a narrow screen). measured, not guessed from its length: after every
    render and resize, any group wider than the paragraph gets is-long.
  */
  function fitFacts(node: HTMLElement) {
    const check = () => {
      for (const group of node.querySelectorAll<HTMLElement>('.intro__group')) {
        group.classList.remove('is-long');
        if (group.getBoundingClientRect().width > node.clientWidth) group.classList.add('is-long');
      }
    };
    const resized = new ResizeObserver(check);
    resized.observe(node);
    const changed = new MutationObserver(check);
    changed.observe(node, { childList: true, subtree: true, characterData: true });
    document.fonts.ready.then(check);
    return {
      destroy() {
        resized.disconnect();
        changed.disconnect();
      },
    };
  }

  const now = $derived(live.now ?? initialNow);
  const listening = $derived(now?.status === 'playing');

  // when nothing's playing, "just listened to" names one of my last five
  // songs, picked once per visit so it doesn't hop around on every poll
  let picked = $state<{ track: Track } | null>(null);
  $effect(() => {
    const pool = now?.status === 'recent' ? now.pool : undefined;
    if (!picked && pool?.length) picked = pool[Math.floor(Math.random() * pool.length)];
  });
  const current = $derived(now && now.status !== 'unavailable' ? now : null);
  const song = $derived(listening ? current : (picked ?? current));
  const artist = $derived(song ? song.track.artists[0] : '');
  const game = $derived(live.game);
  const seen = $derived(live.ended ?? lastSeen);

  // how long i've been in the game, for the invader's pill: "for 47 min",
  // ticking every 30 seconds
  let clock = $state(Date.now());
  $effect(() => {
    if (!game?.startedAt) return;
    const t = setInterval(() => (clock = Date.now()), 30_000);
    return () => clearInterval(t);
  });
  const playingFor = $derived(game?.startedAt ? duration((clock - game.startedAt) / 60_000) : '');

  // the space invader's two frames, an 11 × 8 pixel grid each
  const INVADER = [
    'M2 0h1v1h-1zM8 0h1v1h-1zM3 1h1v1h-1zM7 1h1v1h-1zM2 2h7v1h-7zM1 3h2v1h-2zM4 3h3v1h-3zM8 3h2v1h-2zM0 4h11v1h-11zM0 5h1v1h-1zM2 5h7v1h-7zM10 5h1v1h-1zM0 6h1v1h-1zM2 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM3 7h2v1h-2zM6 7h2v1h-2z',
    'M2 0h1v1h-1zM8 0h1v1h-1zM0 1h1v1h-1zM3 1h1v1h-1zM7 1h1v1h-1zM10 1h1v1h-1zM0 2h1v1h-1zM2 2h7v1h-7zM10 2h1v1h-1zM0 3h3v1h-3zM4 3h3v1h-3zM8 3h3v1h-3zM0 4h11v1h-11zM1 5h9v1h-9zM2 6h1v1h-1zM8 6h1v1h-1zM1 7h1v1h-1zM9 7h1v1h-1z',
  ];
</script>

<!--
  a note on the markup: svelte keeps a single space wherever there's
  whitespace between two tags, but drops it at the start and end of a
  block. so each version of the sentence is its own branch, spaces and
  all, and a fact and its sprite are written touching. the sprites
  themselves are inline-flex boxes, which ignore the whitespace between
  their children, so the tags inside them can sit on their own lines.
-->

<!-- a fact and its live sprite never wrap apart, and a fact stays on one
     line unless it's too wide to fit anywhere (fitFacts decides) -->
{#snippet fact(text: string, href: string | null | undefined, kind: string, isLive = false)}
  <span class="intro__group">{@render word(text, href, kind, isLive)}{@render sprite(kind, isLive)}</span>
{/snippet}

{#snippet word(text: string, href: string | null | undefined, kind: string, isLive: boolean)}
  {#if href}
    <a class="intro__fact" class:is-live={isLive} data-kind={kind} {href} target="_blank" rel="noopener">{text}</a>
  {:else}
    <span class="intro__fact" class:is-live={isLive} data-kind={kind}>{text}</span>
  {/if}
{/snippet}

<!-- live sprites: a tiny equalizer after the song that's playing, and a
     space invader marching after the game i'm in. each opens a small pill
     on hover, or on focus/tap (tabindex makes it reachable on a phone) -->
{#snippet sprite(kind: string, isLive: boolean)}
  {#if isLive && kind === 'listened'}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (focusable on purpose: a tap or tab opens its pill) -->
    <span class="intro__live" tabindex="0" role="img" aria-label="Listening right now, via stats.fm">
      <span class="intro__sprite intro__eq" aria-hidden="true">
        <i></i>
        <i></i>
        <i></i>
        <i></i>
      </span>
      <span class="intro__pill" aria-hidden="true">
        <strong>Listening right now</strong>
        via stats.fm
      </span>
    </span>
  {:else if isLive && kind === 'played'}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex (focusable on purpose: a tap or tab opens its pill) -->
    <span
      class="intro__live"
      tabindex="0"
      role="img"
      aria-label="I’m literally playing right now{playingFor ? `, for ${playingFor}` : ''}, according to Discord"
    >
      <svg class="intro__sprite intro__invader" viewBox="0 0 11 8" aria-hidden="true">
        <path class="intro__invader-a" d={INVADER[0]} />
        <path class="intro__invader-b" d={INVADER[1]} />
      </svg>
      <span class="intro__pill" aria-hidden="true">
        <strong>I’m literally playing right now</strong>
        {playingFor ? `for ${playingFor}, ` : ''}according to Discord
      </span>
    </span>
  {/if}
{/snippet}

<!-- "★★★" and, for a half star, the left half of one more -->
{#snippet stars(rating: number)}
  <span class="intro__stars" role="img" aria-label="{rating} out of 5 stars">
    <span aria-hidden="true">{'★'.repeat(Math.floor(rating))}{#if rating % 1}<span class="intro__half">★</span>{/if}</span>
  </span>
{/snippet}

{#snippet music()}
  {#if listening}
    listening to {@render fact(tidy(song!.track.name), song!.track.url, 'listened', true)} by {@render fact(artist, null, 'listened')}
  {:else}
    just listened to {@render fact(artist, null, 'listened')}’s {@render fact(tidy(song!.track.name), song!.track.url, 'listened')}
  {/if}
{/snippet}

<p class="intro" aria-live="polite" use:fitFacts>
  {#if game && song}
    I’m currently playing {@render fact(game.name, null, 'played', true)} and {@render music()}.
  {:else if game}
    I’m currently playing {@render fact(game.name, null, 'played', true)}.
  {:else if seen && song && listening}
    I was last seen playing {@render fact(seen.name, seen.url, 'played')} and I’m {@render music()} right now.
  {:else if seen && song}
    I was last seen playing {@render fact(seen.name, seen.url, 'played')} and {@render music()}.
  {:else if seen}
    I was last seen playing {@render fact(seen.name, seen.url, 'played')}.
  {:else if song}
    {listening ? 'I’m' : 'I'} {@render music()}.
  {/if}
  {#if film && video}
    I recently rated {@render fact(film.title, film.link, 'watched')} {@render stars(film.rating)} and plan to watch a video from
    {@render fact(video.channel, video.link, 'saved')} next.
  {:else if film}
    I recently rated {@render fact(film.title, film.link, 'watched')} {@render stars(film.rating)}.
  {:else if video}
    I plan to watch a video from {@render fact(video.channel, video.link, 'saved')} next.
  {/if}
</p>
