/*
  the knobs for the saved stat.
*/

// the public "Up Next" playlist on youtube
export const PLAYLIST_ID = 'PLGoyWlqpVGqM';

// once a day, eastern time (12:20 am)
export const RUN_HOUR = 0;
export const RUN_MINUTE = 20;

// the api returns 50 videos a page; stop after this many pages
export const MAX_PAGES = 10;

export const TIMEOUT_MS = 8000;

// the playlist started in december 2026; months before it have no row
// (so they read "no data yet", not "0 videos")
export const FIRST_MONTH = '2026-12';
