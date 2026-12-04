<!--
  how i'd build this: ask /api/now-playing once on load, then again every
  30 seconds while the tab is visible (no point polling a background tab).
  after 5 minutes it stops, so a tab left open all day goes quiet. the card
  dims and says so, and clicking it (or coming back to the tab) asks once
  and starts a fresh 5 minutes.
  the answer decides the card: "listening now" with moving bars, "last
  played" with how long ago, or no card at all if nothing answered.

  from scratch you'd do the same with fetch + setInterval + innerHTML;
  svelte's $state re-renders the card whenever `now` changes, so the fetch
  just assigns and the markup follows.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { NowPlaying } from '../../lib/now-playing';
  import { live } from '../../lib/live.svelte';
  import './NowPlaying.css';

  const POLL_MS = 30_000;
  const POLL_FOR_MS = 5 * 60_000;

  let now = $state<NowPlaying | null>(null);
  let paused = $state(false);
  let startedAt = Date.now();
  // the song that was playing on the last check, so we can tell when it ends
  let lastPlaying: string | null = null;

  // while a song plays the listened row shows it, so this card only covers "last played"
  const shown = $derived(now && now.status === 'recent' ? now : null);
  const kicker = $derived(
    shown?.status === 'playing' ? 'Listening now' : shown?.status === 'recent' ? `Last played ${ago(shown.endedAt)}` : ''
  );
  const artists = $derived(shown ? shown.track.artists.slice(0, 3).join(', ') : '');

  function ago(iso: string) {
    const minutes = Math.round((Date.now() - Date.parse(iso)) / 60_000);
    const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (minutes < 60) return rtf.format(-Math.max(minutes, 1), 'minute');
    if (minutes < 60 * 24) return rtf.format(-Math.round(minutes / 60), 'hour');
    return rtf.format(-Math.round(minutes / 1440), 'day');
  }

  async function refresh() {
    try {
      // no-store: always ask the route, never a copy the browser kept
      const res = await fetch('/api/now-playing', { cache: 'no-store' });
      const body = (await res.json()) as NowPlaying;
      now = body;
      // share it with the listened row: its marker pulses while a song plays
      live.now = body;

      // a song that was playing last time and isn't now has ended (or been
      // skipped): one more for the listened row. it's a nudge for whoever's
      // watching, not a real count; the real number comes back on reload.
      const playing = body.status === 'playing' ? body.track.url ?? `${body.track.name}·${body.track.artists[0]}` : null;
      if (lastPlaying && lastPlaying !== playing) live.heard += 1;
      lastPlaying = playing;
    } catch {
      // keep whatever we showed last rather than flashing the card away
    }
  }

  // ask right away and give polling a fresh 5 minutes
  function resume() {
    startedAt = Date.now();
    paused = false;
    refresh();
  }

  onMount(() => {
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible' || paused) return;
      if (Date.now() - startedAt >= POLL_FOR_MS) paused = true;
      else refresh();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && resume();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });
</script>

{#if shown}
  <!-- the resume button sits over the card as a sibling, since a button
       can't go inside the card's link -->
  <div class="now-playing-wrap" data-paused={paused}>
  <svelte:element
    this={shown.track.url ? 'a' : 'div'}
    href={shown.track.url}
    class="now-playing"
    data-status={shown.status}
    aria-live="polite"
  >
    {#if shown.track.image}
      <img class="now-playing__art" src={shown.track.image} alt="" width="56" height="56" loading="lazy" />
    {:else}
      <span class="now-playing__art" aria-hidden="true"></span>
    {/if}
    <span class="now-playing__text">
      <span class="now-playing__kicker">
        {#if shown.status === 'playing'}
          <span class="now-playing__bars" aria-hidden="true"><i></i><i></i><i></i></span>
        {/if}
        {kicker}
      </span>
      <span class="now-playing__title">{shown.track.name}</span>
      <span class="now-playing__artist">{artists}</span>
    </span>
  </svelte:element>
  {#if paused}
    <button type="button" class="now-playing__resume" onclick={resume}>
      <span class="now-playing__pill">Live data paused</span>
    </button>
  {/if}
  </div>
{/if}
