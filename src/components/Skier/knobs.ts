/*
  the knobs for the skier who comes down the left edge of the home page.
*/

// where the skier sits in the window as you scroll, from the top (0) to
// the bottom (1). they keep pace with you, a little above the middle
export const RIDE_AT = 0.45;

// the slalom: how far apart the turns are, in px of page, and how wide
// they swing (a share of the gutter they ski in)
export const TURN_EVERY = 260;
export const SWING = 0.28;

// how big the skier is: a share of the gutter, within these sizes (px)
export const SIZE = [16, 40] as const;
