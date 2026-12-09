/*
  the knobs for the mosaic dissolve between the home page and a case study.
*/

// pages that get the dissolve, coming or going
export const STUDY_PATH = '/work/';

// how big each block is, in css pixels
export const BLOCK = 28;

// how many steps the dissolve takes, and how long all of them take
export const FRAMES = 12;
export const DURATION_MS = 720;

// how much the blocks sweep in a direction (0 = pure noise, 1 = a clean
// wipe). opening a case study sweeps left to right; leaving one, back
export const SWEEP = 0.35;
