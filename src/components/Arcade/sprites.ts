/*
  how i'd build this: the arcade strip's sprites, drawn as grids of
  letters (one letter per pixel, a dot is see-through), so the drawing is
  right here in the code. the aliens have two frames (the wiggle on each
  step), the ship and the burst have one.

  they're my own aliens in the old one-colour arcade style, in the site's
  stat colours, not copies of any real game's.

  from scratch: a 2d array per frame, and a loop that draws a square for
  every filled cell.
*/

export const PALETTE: Record<string, string> = {
  w: 'var(--color-snow)',
  f: 'var(--color-frost)',
  k: 'var(--color-cobalt-deep)',
  p: 'var(--color-listened)',
  y: 'var(--color-watched)',
  g: 'var(--color-played)',
  l: 'var(--color-solved)',
  o: 'var(--color-saved)',
  m: 'var(--color-wished)',
};

export interface Alien {
  name: string;
  frames: [string[], string[]];
}

// a jellyfish: a round bell, tentacles that swap sides each step
const jelly = (c: string): Alien => {
  const bell = ['...cccc...', '..cccccc..', '.cc.cc.cc.', 'cccccccccc', 'cccccccccc'].map((r) => r.replaceAll('c', c));
  return {
    name: 'jelly',
    frames: [
      [...bell, '.c..cc..c.', 'c..c..c..c', '.c......c.'].map((r) => r.replaceAll('c', c)),
      [...bell, '..c.cc.c..', '.c.c..c.c.', 'c........c'].map((r) => r.replaceAll('c', c)),
    ],
  };
};

// a saucer: a dome with a pilot, and running lights that chase each step
const saucer = (c: string): Alien => {
  const top = ['....cc....', '...cwwc...', '..cwkkwc..', '.cccccccc.'];
  return {
    name: 'saucer',
    frames: [
      [...top, 'ccyccyccyc', '.cccccccc.', '..c....c..', '.c......c.'].map((r) => r.replaceAll('c', c)),
      [...top, 'cyccyccycc', '.cccccccc.', '...c..c...', '..c....c..'].map((r) => r.replaceAll('c', c)),
    ],
  };
};

// a winged eyeball: wings up, then down
const eye = (c: string): Alien => ({
  name: 'eye',
  frames: [
    ['c........c', 'cc......cc', 'ccc.ww.ccc', '.ccwwkwcc.', '..cwwwwc..', '...cwwc...', '....cc....', '..........'].map((r) =>
      r.replaceAll('c', c)
    ),
    ['..........', '..........', '....ww....', '..cwwkwc..', 'ccccwwcccc', 'cc.cwwc.cc', 'c...cc...c', '..........'].map((r) =>
      r.replaceAll('c', c)
    ),
  ],
});

// the formation, left to right: each kind in a few of the stat colours
export const FORMATION: Alien[] = [
  saucer('l'), jelly('p'), eye('y'), saucer('g'), jelly('o'), eye('m'), saucer('p'), jelly('l'), eye('g'),
];

export const SHIP = ['....g....', '...ggg...', '...gwg...', '.ggggggg.', 'ggggggggg', 'gg.....gg'];

export const BURST = [
  'w...w...w.',
  '.w..w..w..',
  '..w...w...',
  'ww.....ww.',
  '..w...w...',
  '.w..w..w..',
  'w...w...w.',
  '..........',
];

// every filled pixel as [x, y, colour], for drawing one frame
export function pixels(rows: string[]): [number, number, string][] {
  const out: [number, number, string][] = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => PALETTE[ch] && out.push([x, y, PALETTE[ch]])));
  return out;
}
