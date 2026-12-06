/*
  how i'd build this: the solved row's marker opens three little bubbles
  instead of one card: my latest mini, my best krillion of the last 60
  days, and my latest wordle. each is one row from the puzzles table,
  turned into the same highlight shape every other card uses, so the row
  can draw them with its usual card pieces.

  (once discord can take a day's krillion result, the middle one becomes
  "latest krillion" instead of "best".)
*/
import type { Highlight } from './summaries';

interface PuzzleRow {
  day: string;
  score: number | null;
  solved: number;
  detail: string | null;
}

// 'YYYY-MM-DD' → "Dec 4"
const short = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// 189 seconds → "3:09"
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const detail = (row: PuzzleRow) => (row.detail ? (JSON.parse(row.detail) as Record<string, unknown>) : {});

export async function solvedTrio(db: D1Database, fromDay: string): Promise<Highlight[]> {
  const latest = (game: string) =>
    db
      .prepare('SELECT day, score, solved, detail FROM puzzles WHERE game = ? ORDER BY day DESC LIMIT 1')
      .bind(game)
      .first<PuzzleRow>();
  try {
    const [mini, krillion, wordle] = await Promise.all([
      latest('mini'),
      db
        .prepare(
          "SELECT day, score, solved, detail FROM puzzles WHERE game = 'krillion' AND solved = 1 AND day >= ? ORDER BY score DESC, day DESC LIMIT 1"
        )
        .bind(fromDay)
        .first<PuzzleRow>(),
      latest('wordle'),
    ]);

    const out: Highlight[] = [];
    if (mini?.score != null) {
      out.push({
        kicker: 'The Mini',
        title: clock(mini.score),
        sub: short(mini.day),
        meta: detail(mini).usedAid ? 'with help' : 'no help',
        image: null,
        url: 'https://www.nytimes.com/crosswords/game/mini',
      });
    }
    if (krillion?.score != null) {
      out.push({
        kicker: 'Best Krillion',
        title: `${krillion.score.toLocaleString('en-US')} points`,
        sub: short(krillion.day),
        meta: 'last 60 days',
        image: null,
        url: 'https://krillion.io',
      });
    }
    if (wordle) {
      out.push({
        kicker: 'Wordle',
        title: wordle.solved && wordle.score ? `${wordle.score}/6` : 'X/6',
        sub: short(wordle.day),
        meta: detail(wordle).hardMode ? 'hard mode' : '',
        image: null,
        url: 'https://www.nytimes.com/games/wordle/index.html',
      });
    }
    return out;
  } catch {
    return [];
  }
}
