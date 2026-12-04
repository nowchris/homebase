/*
  how i'd build this: the number is every daily puzzle i finished that
  month, across games. the flyover card picks my best krillion day (the
  only game with a score to brag about so far) and lists what else i
  solved that day.
*/
import type { Summary } from '../../collectors/summary';
import { ALL_GAMES_FROM, GAME_NAMES } from './knobs.ts';

export interface Puzzle {
  day: string;
  game: string;
  solved: number;
  score: number | null;
}

export function summarizeSolved(month: string, puzzles: Puzzle[]): Summary {
  const solved = puzzles.filter((p) => p.solved);
  const best = solved.filter((p) => p.game === 'krillion' && p.score !== null).sort((a, b) => b.score! - a.score!)[0];
  const sameDay = best ? solved.filter((p) => p.day === best.day && p.game !== 'krillion').map((p) => GAME_NAMES[p.game] ?? p.game) : [];
  const games = [...new Set(solved.map((p) => GAME_NAMES[p.game] ?? p.game))];

  return {
    value: solved.length,
    status: month >= ALL_GAMES_FROM ? 'ready' : 'approx',
    note: games.length ? games.join(', ') : null,
    highlight: best
      ? {
          kicker: 'Best puzzle day',
          title: `Krillion, ${best.score} points`,
          sub: new Date(`${best.day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          meta: sameDay.length ? `Also solved ${sameDay.join(' and ')}` : 'Daily puzzle',
          image: null,
          url: 'https://krillion.io',
        }
      : null,
  };
}
