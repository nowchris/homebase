/*
  the knobs for the listened stat. change a value here, nothing else moves.
*/

// your stats.fm profile
export const STATSFM_USER = 'chrisnow';

// stats.fm public api root
export const STATSFM_API = 'https://api.stats.fm/api/v1';

// once a day, eastern time (12:25 am); each collector gets its own
// minute so they don't all fire at once
export const RUN_HOUR = 0;
export const RUN_MINUTE = 25;

// give up on a slow stats.fm answer after this long
export const TIMEOUT_MS = 5000;
