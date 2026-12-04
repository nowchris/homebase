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

// wordle and the mini aren't collected yet (see README), so a month that
// only has krillion is marked approximate. flip this once they are.
export const ALL_GAMES_CONNECTED = false;
