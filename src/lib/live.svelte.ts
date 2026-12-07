/*
  how i'd build this: the intro, the stat rows and the now playing poller
  are separate islands on the page, but they share what's happening right
  now. a module that all of them import is shared (the browser loads it
  once), so a $state object here works like a tiny global store: the
  poller and the lanyard socket write into it, and everything reading it
  updates.

  from scratch you'd use a custom event on window, or a plain object with
  a subscribe function. svelte's $state gives that reactivity for free.
*/
import type { NowPlaying } from './now-playing';
import type { LastSeen } from './last-played';
import type { Game } from './presence/game';

export const live = $state<{
  now: NowPlaying | null; // what's playing
  heard: number; // songs that finished while this page was open
  game: Game | null; // what i'm playing, from discord
  ended: LastSeen | null; // a game that stopped while the page was open: "was seen playing … just now"
  wake: number; // bumped when someone opens the listened card, so a poller that went quiet asks again
}>({
  now: null,
  heard: 0,
  game: null,
  ended: null,
  wake: 0,
});
