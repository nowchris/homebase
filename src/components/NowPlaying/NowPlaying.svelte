<!--
  how i'd build this: the now playing poller, with no markup of its own.
  it asks /api/now-playing once on load, then every 30 seconds while the
  tab is visible (no point polling a background tab). after 5 minutes it
  goes quiet, so a tab left open all day stops asking. coming back to the
  tab, or opening the listened card, asks once and starts a fresh 5
  minutes.

  what it hears goes into the shared live store, where the intro and the
  listened row pick it up: "listening now" with the live marker, or
  "last played …".

  from scratch you'd do the same with fetch + setInterval, writing into a
  plain object other code watches; svelte's $state is that object.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { NowPlaying } from '../../lib/now-playing';
  import { live } from '../../lib/live.svelte';

  const POLL_MS = 30_000;
  const POLL_FOR_MS = 5 * 60_000;

  let paused = false;
  let startedAt = Date.now();
  // the song that was playing on the last check, so we can tell when it ends
  let lastPlaying: string | null = null;

  async function refresh() {
    try {
      // no-store: always ask the route, never a copy the browser kept
      const res = await fetch('/api/now-playing', { cache: 'no-store' });
      const body = (await res.json()) as NowPlaying;
      live.now = body;

      // a song that was playing last time and isn't now has ended (or been
      // skipped): one more for the listened row. it's a nudge for whoever's
      // watching, not a real count; the real number comes back on reload.
      const playing = body.status === 'playing' ? body.track.url ?? `${body.track.name}·${body.track.artists[0]}` : null;
      if (lastPlaying && lastPlaying !== playing) live.heard += 1;
      lastPlaying = playing;
    } catch {
      // keep whatever we had rather than flashing the card away
    }
  }

  // ask right away and give polling a fresh 5 minutes (only if it had stopped)
  function resume() {
    startedAt = Date.now();
    if (!paused) return;
    paused = false;
    refresh();
  }

  // the listened card bumps live.wake when someone opens it
  let seenWake = live.wake;
  $effect(() => {
    if (live.wake !== seenWake) {
      seenWake = live.wake;
      resume();
    }
  });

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
