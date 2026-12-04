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
