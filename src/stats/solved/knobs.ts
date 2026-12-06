/*
  the knobs for the solved stat.
*/

// once a day, eastern time (12:30 am), look for newly imported puzzles
export const RUN_HOUR = 0;
export const RUN_MINUTE = 30;

// display names on the flyover card
export const GAME_NAMES: Record<string, string> = {
  krillion: 'Krillion',
  wordle: 'Wordle',
  mini: 'The Mini',
};

// wordle and the mini are collected from dec 4 2026 (the nyt job), so
// months before this one are missing them and are marked approximate
export const ALL_GAMES_FROM = '2027-03';

// #solved in Flexipop's Mainframe: i paste krillion's share text there
export const SOLVED_CHANNEL_ID = '1579221485795541135';

// how often the worker reads #solved (krillion is once a day)
export const READ_EVERY_HOURS = 2;

// krillion #1's date, so "Krillion #144" names its own day even when
// posted late (#144 was dec 6 2026)
export const KRILLION_DAY_ONE = '2026-07-16';
