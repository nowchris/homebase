/*
  how i'd build this: puzzles arrive from outside the worker (the
  krillion import, later the nyt job), so this collector doesn't fetch
  anything. once a night it looks for puzzles saved since their month's
  summary was last written and redoes those months. any source can just
  insert rows and the snow report catches up overnight.
*/
import type { Collector } from '../../collectors';
import { upsertSummary } from '../../collectors/summary';
import { easternTime } from '../../lib/months';
import { RUN_HOUR, RUN_MINUTE } from './knobs';
import { summarizeSolved, type Puzzle } from './summarize';

export const solved: Collector = {
  name: 'solved',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return hour === RUN_HOUR && minute === RUN_MINUTE;
  },
  async run(env) {
    const db = env.DB;
    const stale = await db
      .prepare(
        `SELECT DISTINCT substr(p.day, 1, 7) AS month FROM puzzles p
         LEFT JOIN monthly_summaries s ON s.stat = 'solved' AND s.month = substr(p.day, 1, 7)
         WHERE s.updated_at IS NULL OR p.saved_at > s.updated_at`
      )
      .all<{ month: string }>();

    const writes = await Promise.all(
      stale.results.map(async ({ month }) => {
        const { results } = await db
          .prepare('SELECT day, game, solved, score FROM puzzles WHERE substr(day, 1, 7) = ?')
          .bind(month)
          .all<Puzzle>();
        return upsertSummary(db, month, 'solved', summarizeSolved(month, results));
      })
    );
    if (writes.length) await db.batch(writes);
    return writes.length;
  },
};
