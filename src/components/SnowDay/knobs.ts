/*
  the knobs for the snow day: pull past the top of the home page and it
  starts to snow.
*/

// how hard you have to pull: in wheel/trackpad scroll units past the top,
// or px of finger drag on a phone
export const WHEEL_PULL = 500;
export const TOUCH_PULL = 120;

// how long it snows, in seconds (flakes already in the air finish falling)
export const SNOWS_FOR = 7;

// how many flakes start falling each second, per million square px of window
export const FLAKES_PER_SECOND = 90;
