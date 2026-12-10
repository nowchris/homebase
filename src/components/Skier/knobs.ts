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

// how big the skier can get, in px: the 16px sprite at 1×, 2× or 3×,
// the biggest that fits the gutter
export const MAX_SIZE = 48;

// phones: where the run sits across the content (a share of its width,
// from the left) and how far it swings either side
export const PHONE_LANE = 0.80;
export const PHONE_SWING = 0.1;
