/*
  the knobs for the listened stat. change a value here, nothing else moves.
*/

// your stats.fm profile
export const STATSFM_USER = 'chrisnow';

// stats.fm public api root
export const STATSFM_API = 'https://api.stats.fm/api/v1';

// which minute of each hour the collector runs (0-59); spread collectors
// across different minutes so they don't all fire at once
export const RUN_AT_MINUTE = 7;

// give up on a slow stats.fm answer after this long
export const TIMEOUT_MS = 5000;
