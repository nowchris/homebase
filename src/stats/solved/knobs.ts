/*
  the knobs for the solved stat.
*/

// how often the solved collector looks for newly imported puzzles
export const RUN_AT_MINUTE = 45;

// display names on the flyover card
export const GAME_NAMES: Record<string, string> = {
  krillion: 'Krillion',
  wordle: 'Wordle',
  mini: 'The Mini',
};

// wordle and the mini aren't collected yet (see README), so a month that
// only has krillion is marked approximate. flip this once they are.
export const ALL_GAMES_CONNECTED = false;
