/*
  how i'd build this: last job of the night, after every collector has
  run. it writes down where each stat's season total stands today, so
  tomorrow the page can say how much it grew ("+2 hours").

  from scratch this is a nightly "copy today's numbers into a log" job.
*/
import type { Collector } from './index';
import { easternTime } from '../lib/months';
import { currentSeason } from '../lib/seasons';
import { getSeasonSummaries } from '../lib/summaries';

// after the last collector (solved, 12:30 am)
const RUN_HOUR = 0;
const RUN_MINUTE = 45;

const easternDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

export const totals: Collector = {
  name: 'totals',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return hour === RUN_HOUR && minute === RUN_MINUTE;
  },
  async run(env, now) {
    const season = currentSeason(now);
    const day = easternDay(now);
    const summaries = await getSeasonSummaries(env.DB, season, day);
    const writes = [...summaries.values()].map((s) =>
      env.DB.prepare('INSERT OR REPLACE INTO daily_totals (day, stat, season, value) VALUES (?, ?, ?, ?)').bind(day, s.stat, season, s.value)
    );
    if (writes.length) await env.DB.batch(writes);
    return writes.length;
  },
};
