/*
  the knobs for the changed stat. scripts/code-daily.ts reads these too,
  so this file imports nothing.
*/

// where my repositories live, under my home folder (searched two levels deep)
export const REPOS_DIR = 'Documents/Repositories';

// a year to rank against, plus the 60 days the oldest stretch covers
export const HISTORY_DAYS = 430;

// files that aren't really code i wrote: lockfiles, minified and built output, data
export const SKIP_FILES =
  /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|\.min\.(js|css)|\.map|\.csv|\.json|\.svg|\.xml)$|(^|\/)(dist|build|vendor|node_modules|bin|obj|packages)\//i;

// one file changing by more than this in one commit is a paste or a generator
export const MAX_LINES_PER_FILE = 2000;

// how long the laptop job can go quiet before /status and #wrap say so
export const STALE_DAYS = 3;

// where that warning is posted (#wrap)
export const STALE_CHANNEL_ID = '1579339137134108683';

// when the worker checks, eastern time (9:30 pm)
export const CHECK_HOUR = 21;
export const CHECK_MINUTE = 30;
