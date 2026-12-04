/*
  the knobs for the wished stat.
*/

// when the daily wishlist check runs, eastern time (12:10 am)
export const RUN_HOUR = 0;
export const RUN_MINUTE = 10;

// new games get their name from the steam store, one request each; a
// worker run allows 50 requests, so look up at most this many per run
// (the rest get theirs the next night)
export const NAME_LOOKUPS_PER_RUN = 20;
