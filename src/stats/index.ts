/*
  how i'd build this: the six stats in display order, as data instead of
  six hand-written rows. the page loops over this list, so reordering or
  hiding a stat is a one-line change here. each key matches its folder in
  src/stats/<key>/. `link` is where a highlight card points when its
  summary didn't save a link of its own.
*/
export const stats = [
  { key: 'listened', label: 'listened to', unit: ['song', 'songs'], link: 'https://stats.fm/chrisnow' },
  { key: 'watched', label: 'watched', unit: ['film', 'films'], link: 'https://letterboxd.com/chrisnow/' },
  { key: 'played', label: 'played', unit: ['hour', 'hours'], link: null },
  { key: 'solved', label: 'solved', unit: ['puzzle', 'puzzles'], link: 'https://krillion.io' },
  { key: 'saved', label: 'saved', unit: ['video', 'videos'], link: 'https://www.youtube.com/playlist?list=PLGoyWlqpVGqM' },
  { key: 'wished', label: 'wished for', unit: ['game', 'games'], link: null },
] as const;

export type StatKey = (typeof stats)[number]['key'];
