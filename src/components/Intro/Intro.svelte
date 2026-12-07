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

  once i publish a weekly wrap (src/wrap), it moves in under the live
  line: the week in superlatives, a few short lines written by haiku
  from real numbers and checked against them. the live line keeps the
  top (what i'm playing and listening to), and the film and video half
  steps aside, since the week covers that. each wrap line gets a little
  award ribbon in its stat's color, stamped on once as the page loads,
  under a handwritten kicker in the same pink ink as the name's scribbles.

  from scratch: the same sentence built with template strings and
  innerHTML, re-run whenever the poll or the socket brings something new.
-->
<script lang="ts">
  import type { NowPlaying, Track } from '../../lib/now-playing';
  import type { LastSeen } from '../../lib/last-played';
  import type { NextVideo, RatedFilm } from '../../lib/intro';
  import type { Wrap } from '../../lib/wrap';
  import type { Kind, WrapPart } from '../../wrap/check';
  import { live } from '../../lib/live.svelte';
  import './Intro.css';

  interface Props {
    initialNow: NowPlaying | null; // the server's answer, until the first poll
    lastSeen: LastSeen | null;     // newest steam game
    film: RatedFilm | null;
    video: NextVideo | null;
    wrap: Wrap | null;             // the week's published wrap, if there is one
  }
  let { initialNow, lastSeen, film, video, wrap }: Props = $props();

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
  // the kicker's date: "the week of Nov 30"
  const weekOf = wrap
    ? new Date(`${wrap.week}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    : '';
  // a line's ribbon takes the color of the first thing it names
  const ribbonKind = (line: WrapPart[]) =>
    line.find((p): p is { fact: string; kind: Kind } => 'fact' in p)?.kind ?? 'none';
  const seen = $derived(live.ended ?? lastSeen);

  // "47 min", "1 hr 12 min", ticking every 30 seconds (shown in the invader's pill)
  let clock = $state(Date.now());
  $effect(() => {
    if (!game?.startedAt) return;
    const t = setInterval(() => (clock = Date.now()), 30_000);
    return () => clearInterval(t);
  });
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const playingFor = $derived.by(() => {
    if (!game?.startedAt) return '';
    const minutes = Math.max(1, Math.round((clock - game.startedAt) / 60_000));
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (!h) return `${m} min`;
    return m ? `${h} hr ${m} min` : plural(h, 'hour');
  });
</script>

<!-- a fact and its live sprite never wrap apart, and a fact stays on one
     line unless it's too wide to fit anywhere (fitFacts decides) -->
{#snippet fact(text: string, href: string | null | undefined, kind: string, isLive = false)}
  <span class="intro__group">{#if href}<a class="intro__fact" class:is-live={isLive} data-kind={kind} {href} target="_blank" rel="noopener">{text}</a
    >{:else}<span class="intro__fact" class:is-live={isLive} data-kind={kind}>{text}</span
    >{/if}{#if isLive && kind === 'listened'}{@render equalizer()}{:else if isLive && kind === 'played'}{@render invader()}{/if}</span
  >
{/snippet}

<!-- live sprites: a tiny equalizer after the song that's playing, and a
     space invader marching after the game i'm in. each opens a small pill
     on hover, or on focus/tap (tabindex makes it reachable on a phone) -->
{#snippet equalizer()}
  <span class="intro__live" tabindex="0" role="img" aria-label="Listening right now, via stats.fm"
    ><span class="intro__sprite intro__eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span
    ><span class="intro__pill" aria-hidden="true"><strong>Listening right now</strong>via stats.fm</span
  ></span>
{/snippet}

{#snippet invader()}
  <span class="intro__live" tabindex="0" role="img" aria-label="I’m literally playing right now{playingFor ? `, for ${playingFor}` : ''}, according to Discord"
    ><svg class="intro__sprite intro__invader" viewBox="0 0 11 8" aria-hidden="true"
      ><path class="intro__invader-a" d="M2 0h1v1h-1zM8 0h1v1h-1zM3 1h1v1h-1zM7 1h1v1h-1zM2 2h7v1h-7zM1 3h2v1h-2zM4 3h3v1h-3zM8 3h2v1h-2zM0 4h11v1h-11zM0 5h1v1h-1zM2 5h7v1h-7zM10 5h1v1h-1zM0 6h1v1h-1zM2 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM3 7h2v1h-2zM6 7h2v1h-2z" /><path class="intro__invader-b" d="M2 0h1v1h-1zM8 0h1v1h-1zM0 1h1v1h-1zM3 1h1v1h-1zM7 1h1v1h-1zM10 1h1v1h-1zM0 2h1v1h-1zM2 2h7v1h-7zM10 2h1v1h-1zM0 3h3v1h-3zM4 3h3v1h-3zM8 3h3v1h-3zM0 4h11v1h-11zM1 5h9v1h-9zM2 6h1v1h-1zM8 6h1v1h-1zM1 7h1v1h-1zM9 7h1v1h-1z" /></svg
    ><span class="intro__pill" aria-hidden="true"
      ><strong>I’m literally playing right now</strong>{playingFor ? `for ${playingFor}, ` : ''}according to Discord</span
    ></span
  >
{/snippet}

{#snippet music()}
  {#if listening}
    listening to {@render fact(tidy(song!.track.name), song!.track.url, 'listened', true)} by {@render fact(artist, null, 'listened')}
  {:else}
    just listened to {@render fact(artist, null, 'listened')}’s {@render fact(tidy(song!.track.name), song!.track.url, 'listened')}
  {/if}
{/snippet}

{#snippet stars(rating: number)}
  <span class="intro__stars" role="img" aria-label="{rating} out of 5 stars"
    ><span aria-hidden="true">{'★'.repeat(Math.floor(rating))}</span>{#if rating % 1}<span
        class="intro__half"
        aria-hidden="true">★</span
      >{/if}</span
  >
{/snippet}

<p class="intro" aria-live="polite" use:fitFacts>
  {#if game}
    I’m currently playing {@render fact(game.name, null, 'played', true)}{#if song}{' '}and {@render music()}{/if}.
  {:else if seen && song}
    I was last seen playing {@render fact(seen.name, seen.url, 'played')} and {#if listening}I’m {/if}{@render music()}{#if listening}{' '}right now{/if}.
  {:else if seen}
    I was last seen playing {@render fact(seen.name, seen.url, 'played')}.
  {:else if song}
    {listening ? 'I’m' : 'I'} {@render music()}.
  {/if}
  {#if !wrap && (film || video)}
    {#if film}I recently rated {@render fact(film.title, film.link, 'watched')}
      {@render stars(film.rating)}{/if}{#if film && video}{' '}and{/if}{#if video}{film ? ' ' : 'I '}plan to watch a video from {@render fact(video.channel, video.link, 'saved')} next{/if}.
  {/if}
</p>

{#if wrap}
  <section class="week" aria-label="The week of {weekOf}, in superlatives">
    <p class="week__kicker" aria-hidden="true">the week of {weekOf}, in superlatives
      <svg class="week__arrow" viewBox="0 0 30 22"><path d="M2 4c9-1 16 3 18 14m0 0 3.5-5.5M20 18l-5.5-3.5" /></svg>
    </p>
    <ul class="week__lines">
      {#each wrap.lines as line, i}
        <li class="week__line" style="--i: {i}">
          <svg class="week__ribbon" data-kind={ribbonKind(line)} viewBox="0 0 20 26" aria-hidden="true">
            <path class="week__tails" d="M6 14 3 25l4-2.5 2.5 3L11 15M14 14l3 11-4-2.5-2.5 3L9 15" />
            <circle cx="10" cy="9" r="8" />
            <circle class="week__inner" cx="10" cy="9" r="4.5" />
          </svg>
          <span class="week__text">{#each line as part}{#if 'text' in part}{part.text}{:else if 'fact' in part}{@render
                fact(part.fact, null, part.kind)}{:else}{@render stars(part.stars)}{/if}{/each}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}
