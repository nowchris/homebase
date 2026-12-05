/*
  how i'd build this: the now playing card and the listened row are two
  separate islands on the page, but both want to know what's playing. a
  module that both import is shared (the browser loads it once), so a
  $state object here works like a tiny global store: NowPlaying writes the
  latest answer into it, and the listened row reads it and updates.

  from scratch you'd use a custom event on window, or a plain object with
  a subscribe function. svelte's $state gives that reactivity for free.
*/
import type { NowPlaying } from './now-playing';

// the game i'm in right now, from discord via lanyard (see lib/presence)
export interface Game {
  name: string;
  details: string | null;   // e.g. "Teamfight Tactics · In Game"
  startedAt: number | null; // ms since epoch, from discord
  image: string | null;
}

// now: what's playing · heard: songs that finished while this page was open ·
// game: what i'm playing · wake: bumped when someone opens the listened card,
// so a poller that went quiet after 5 minutes asks again
export const live = $state<{ now: NowPlaying | null; heard: number; game: Game | null; wake: number }>({
  now: null,
  heard: 0,
  game: null,
  wake: 0,
});
