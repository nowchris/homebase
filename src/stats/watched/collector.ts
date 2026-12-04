/*
  how i'd build this: every few hours, read the letterboxd feed (the last
  50 or so entries), save any viewing that's new or changed, then redo the
  summary for each month the feed touched. the feed only reaches back a
  few weeks, so older months come from the one-time export import
  (scripts/import-letterboxd.ts).

  "ON CONFLICT DO UPDATE" means a viewing already saved from the export
  gets its poster and any edited review from the feed, instead of being
  counted twice.
*/
import type { Collector } from '../../collectors';
import { upsertSummary } from '../../collectors/summary';
import { easternTime, monthKey, previousMonth } from '../../lib/months';
import { LETTERBOXD_USER, RUN_AT_MINUTE, RUN_EVERY_HOURS, TIMEOUT_MS } from './knobs';
import { parseFeed } from './rss';
import { summarizeWatched, type Watch } from './summarize';

export async function resummarizeWatched(db: D1Database, months: string[]) {
  const statements = await Promise.all(
    months.map(async (month) => {
      const { results } = await db
        .prepare('SELECT * FROM film_watches WHERE substr(watched_date, 1, 7) = ?')
        .bind(month)
        .all<Watch>();
      return upsertSummary(db, month, 'watched', summarizeWatched(results));
    })
  );
  if (statements.length) await db.batch(statements);
}

export const watched: Collector = {
  name: 'watched',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return minute === RUN_AT_MINUTE && hour % RUN_EVERY_HOURS === 0;
  },
  async run(env, tick) {
    const res = await fetch(`https://letterboxd.com/${LETTERBOXD_USER}/rss/`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`letterboxd rss answered ${res.status}`);
    const watches = parseFeed(await res.text());

    if (watches.length) await env.DB.batch(
      watches.map((w) =>
        env.DB.prepare(
          `INSERT INTO film_watches (watched_date, title, year, rating, rewatch, review, poster, link, tmdb_id, source)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'rss')
           ON CONFLICT (watched_date, title, year) DO UPDATE SET rating = excluded.rating, rewatch = excluded.rewatch,
             review = COALESCE(excluded.review, film_watches.review), poster = excluded.poster, link = excluded.link,
             tmdb_id = excluded.tmdb_id`
        ).bind(w.watched_date, w.title, w.year, w.rating, w.rewatch, w.review, w.poster, w.link, w.tmdb_id)
      )
    );

    // the feed only lists films i logged, so a month with none still needs
    // a row saying 0: always redo this month and last month too
    const thisMonth = monthKey(tick);
    const months = [...new Set([thisMonth, previousMonth(thisMonth), ...watches.map((w) => w.watched_date.slice(0, 7))])];
    await resummarizeWatched(env.DB, months);
    return watches.length;
  },
};
