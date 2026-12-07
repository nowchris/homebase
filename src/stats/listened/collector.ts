/*
  how i'd build this: the glue between fetch.ts, compute.ts and the
  database. once a night it asks stats.fm about the current month, saves
  the raw answer in music_months, and writes the summary row the site
  reads. on the 1st it also refreshes last month, so late plays from the
  final hours of the month still land.

  from scratch this is a cron job that calls two functions and runs two
  sql statements. the Collector shape is what src/collectors expects.
*/
import type { Collector } from '../../collectors';
import { dailyAt } from '../../collectors/schedule';
import { upsertSummary } from '../../collectors/summary';
import { monthKey, previousMonth, type MonthKey } from '../../lib/months';
import { summarize } from './compute';
import { fetchMonthStreams, fetchTopTrack } from './fetch';
import { RUN_HOUR, RUN_MINUTE } from './knobs';

async function collectMonth(env: Env, month: MonthKey) {
  const [streams, topTrack] = await Promise.all([fetchMonthStreams(month), fetchTopTrack(month)]);

  // "INSERT ... ON CONFLICT DO UPDATE" = insert, or overwrite if the month is already there
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO music_months (month, streams, top_track, fetched_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (month) DO UPDATE SET streams = excluded.streams, top_track = excluded.top_track, fetched_at = excluded.fetched_at`
    ).bind(month, streams, topTrack ? JSON.stringify(topTrack) : null, new Date().toISOString()),
    upsertSummary(env.DB, month, 'listened', summarize(streams, topTrack)),
  ]);
}

export const listened: Collector = {
  name: 'listened',
  due: dailyAt(RUN_HOUR, RUN_MINUTE),
  async run(env, now) {
    const month = monthKey(now);
    await collectMonth(env, month);

    // the first day of a month: settle the month that just ended
    if (monthKey(new Date(now.getTime() - 24 * 60 * 60 * 1000)) !== month) {
      await collectMonth(env, previousMonth(month));
      return 2;
    }
    return 1;
  },
};
