/*
  the knobs for the played stat.
*/

// when the daily snapshot runs, eastern time (12:05 am)
export const SNAPSHOT_HOUR = 0;
export const SNAPSHOT_MINUTE = 5;

// game sessions: how often the worker asks lanyard what i'm playing
export const SESSION_EVERY_MINUTES = 2;

// if a session went unseen this long (lanyard down, worker skipped) and the
// game is gone when checks resume, it ends where it was last seen
export const STALE_AFTER_MINUTES = 15;

// the #playing channel in Flexipop's Mainframe, where the bot posts each
// start and stop. empty = don't post
export const PLAYING_CHANNEL_ID = '1578783967316938774'; // #playing
