/*
  how i'd build this: the solved row's marker opens three little bubbles
  instead of one card: my latest mini, my latest krillion (sent with /krillion in
  discord), and my latest wordle. each is one row from the puzzles table,
  turned into the same highlight shape every other card uses, so the row
  can draw them with its usual card pieces.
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

export async function solvedTrio(db: D1Database): Promise<Highlight[]> {
  const latest = (game: string) =>
    db
      .prepare('SELECT day, score, solved, detail FROM puzzles WHERE game = ? ORDER BY day DESC LIMIT 1')
      .bind(game)
      .first<PuzzleRow>();
  try {
    const [mini, krillion, wordle] = await Promise.all([
      latest('mini'),
      latest('krillion'),
      latest('wordle'),
    ]);

    const out: Highlight[] = [];
    if (mini?.score != null) {
      out.push({
        kicker: 'The Mini',
        title: clock(mini.score),
        sub: short(mini.day),
        meta: '',
        image: null,
        url: 'https://www.nytimes.com/crosswords/game/mini',
      });
    }
    if (krillion?.score != null) {
      out.push({
        kicker: 'Krillion',
        title: `${krillion.score.toLocaleString('en-US')} points`,
        sub: short(krillion.day),
        // older imported rows have no puzzle number
        meta: detail(krillion).number ? `#${detail(krillion).number}` : '',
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
