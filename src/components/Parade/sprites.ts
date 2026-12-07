/*
  how i'd build this: each sprite is a 12×12 grid of letters, one letter
  per pixel, so you can see the drawing right here in the code. a letter
  picks a colour from PALETTE; a dot is see-through. walkers have two
  frames (a step), items have one and bob instead. all of them face right.

  they're my own little cast, in the site's stat colours, rather than
  anyone's real game characters.

  from scratch: a 2d array per frame, and a loop that draws a square for
  every filled cell.
*/

export const PALETTE: Record<string, string> = {
  k: 'var(--color-cobalt-deep)',
  w: 'var(--color-snow)',
  f: 'var(--color-frost)',
  p: 'var(--color-listened)',
  y: 'var(--color-watched)',
  g: 'var(--color-played)',
  l: 'var(--color-solved)',
  o: 'var(--color-saved)',
  m: 'var(--color-wished)',
};

export interface Sprite {
  name: string;
  frames: string[][]; // one or two frames of 12 rows
  bob?: boolean; // items float up a pixel instead of stepping
}

const mirror = (rows: string[]) => rows.map((r) => [...r].reverse().join(''));

const knight = [
  '....ppp.....',
  '...pp.......',
  '..ffffff....',
  '.ffkkkkf....',
  '.fkwkwkf....',
  '.ffffffff.y.',
  '..gggggg..y.',
  '.fggwwggf.y.',
  '.fggggggfyyy',
  '..gggggg..k.',
];
const slime = [
  '............',
  '............',
  '............',
  '....llll....',
  '...lwlllll..',
  '..llllllll..',
  '..lklllkll..',
  '.llkllllkll.',
  '.llllllllll.',
  '.lllllppllll'.slice(0, 12),
  'llllllllllll',
  '.kkkkkkkkkk.',
];
const cat = mirror([
  '............',
  '............',
  'o...o.......',
  'oo.oo.......',
  'ooooo.......',
  'okoko.....o.',
  'ooooo.....o.',
  '.ooooooooo..',
  '.oooooooooo.',
  '.oooooooooo.',
]);

export const SPRITES: Sprite[] = [
  {
    name: 'knight',
    frames: [
      [...knight, '..ff..ff....', '.kk....kk...'],
      [...knight, '...ffff.....', '...kkkk.....'],
    ],
  },
  {
    name: 'coin',
    bob: true,
    frames: [
      [
        '............',
        '............',
        '....yyyy....',
        '...yyyyyy...',
        '..yywwyyyy..',
        '..yywyykyy..',
        '..yywyykyy..',
        '..yywyykyy..',
        '..yyyyykyy..',
        '...yyyyyy...',
        '....yyyy....',
        '............',
      ],
    ],
  },
  {
    name: 'slime',
    // the hop: the same blob a row higher, its shadow left behind
    frames: [slime, [...slime.slice(1, 11), '............', slime[11]]],
  },
  {
    name: 'heart',
    bob: true,
    frames: [
      [
        '............',
        '............',
        '.pppp..pppp.',
        'ppwwpppppppp',
        'ppwppppppppp',
        'pppppppppppp',
        '.pppppppppp.',
        '..pppppppp..',
        '...pppppp...',
        '....pppp....',
        '.....pp.....',
        '............',
      ],
    ],
  },
  {
    name: 'bat',
    frames: [
      [
        '............',
        '............',
        'f..........f',
        'ff........ff',
        'fff.ffff.fff',
        '.fffkffkfff.',
        '..ffffffff..',
        '...ff..ff...',
        '............',
        '............',
        '............',
        '............',
      ],
      [
        '............',
        '............',
        '............',
        '....ffff....',
        '...fkffkf...',
        '.ffffffffff.',
        'fff.ffff.fff',
        'ff..f..f..ff',
        'f..........f',
        '............',
        '............',
        '............',
      ],
    ],
  },
  {
    name: 'potion',
    bob: true,
    frames: [
      [
        '............',
        '.....kk.....',
        '.....ff.....',
        '....ffff....',
        '.....ff.....',
        '....fmmf....',
        '...fmmmmf...',
        '..fmwmmmmf..',
        '..fmmmmmmf..',
        '..fmmmmmmf..',
        '...ffffff...',
        '............',
      ],
    ],
  },
  {
    name: 'ghost',
    frames: [
      [
        '............',
        '....wwww....',
        '...wwwwww...',
        '..wwwwwwww..',
        '..wwwkwwkw..',
        '..wwwkwwkw..',
        '..wwpwwwwp..',
        '..wwwwkkww..',
        '..wwwwwwww..',
        '...wwwwwww..',
        '....wwwww...',
        '.......www..',
      ],
      [
        '............',
        '....wwww....',
        '...wwwwww...',
        '..wwwwwwww..',
        '..wwwkwwkw..',
        '..wwwkwwkw..',
        '..wwpwwwwp..',
        '..wwwwkkww..',
        '..wwwwwwww..',
        '..wwwwwww...',
        '...wwwww....',
        '..www.......',
      ],
    ],
  },
  {
    name: 'gem',
    bob: true,
    frames: [
      [
        '............',
        '............',
        '...gggggg...',
        '..gwwggggg..',
        '.gwgggggggg.',
        'gggggggggggg',
        '.gggggggggg.',
        '..gggggggg..',
        '...gggggg...',
        '....gggg....',
        '.....gg.....',
        '............',
      ],
    ],
  },
  {
    name: 'cat',
    frames: [
      [...cat, mirror(['.o.o...o.o..'])[0], mirror(['.k.k...k.k..'])[0]],
      [...cat, mirror(['..oo...oo...'])[0], mirror(['..kk...kk...'])[0]],
    ],
  },
  {
    name: 'chest',
    bob: true,
    frames: [
      [
        '............',
        '............',
        '............',
        '..oooooooo..',
        '.oooooooooo.',
        '.oyyyyyyyyo.',
        '.ooooykyooo.',
        '.oooooooooo.',
        '.oyyyyyyyyo.',
        '.oooooooooo.',
        '.oooooooooo.',
        '............',
      ],
    ],
  },
];

// every filled pixel as [x, y, colour], for drawing one frame
export function pixels(rows: string[]): [number, number, string][] {
  const out: [number, number, string][] = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => PALETTE[ch] && out.push([x, y, PALETTE[ch]])));
  return out;
}
