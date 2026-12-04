/*
  the knobs for the saved stat.
*/

// the public "Up Next" playlist on youtube
export const PLAYLIST_ID = 'PLGoyWlqpVGqM';

// check every this many hours, at RUN_AT_MINUTE past (eastern)
export const RUN_EVERY_HOURS = 2;
export const RUN_AT_MINUTE = 35;

// the api returns 50 videos a page; stop after this many pages
export const MAX_PAGES = 10;

export const TIMEOUT_MS = 8000;

// the playlist started in december 2026; months before it have no row
// (so they read "no data yet", not "0 videos")
export const FIRST_MONTH = '2026-12';
