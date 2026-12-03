/*
  how i'd build this: the six stats in display order, as data instead of
  six hand-written rows. the page loops over this list, so reordering or
  hiding a stat is a one-line change here. each key matches its folder in
  src/stats/<key>/ once the collectors exist (phase 4).
*/
export const stats = [
  { key: 'listened', label: 'listened to', unit: ['song', 'songs'] },
  { key: 'watched', label: 'watched', unit: ['film', 'films'] },
  { key: 'played', label: 'played', unit: ['hour', 'hours'] },
  { key: 'solved', label: 'solved', unit: ['puzzle', 'puzzles'] },
  { key: 'saved', label: 'saved', unit: ['video', 'videos'] },
  { key: 'wished', label: 'wished for', unit: ['game', 'games'] },
] as const;

export type StatKey = (typeof stats)[number]['key'];
