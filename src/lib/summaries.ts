/*
  how i'd build this: the one place the public site reads from D1. it asks
  for one month's summary rows and, in the same query, each stat's best
  month ever, so the percent on each row ("62% of my busiest month") is
  worked out here rather than stored and left to go stale.

  only monthly_summaries is read. the raw tables (music_months and the rest
  to come) stay private to the collectors.
*/
import type { StatKey } from '../stats';
import type { MonthKey } from './months';

export interface Highlight {
  kicker: string;
  title: string;
  sub: string;
  meta: string;
  image: string | null;
}

export interface StatSummary {
  stat: StatKey;
  value: number;
  percent: number; // 0 to 100
  status: 'ready' | 'approx';
  note: string | null;
  highlight: Highlight | null;
}

interface Row {
  stat: StatKey;
  value: number;
  best: number;
  status: 'ready' | 'approx';
  note: string | null;
  highlight: string | null;
}

export async function getMonthSummaries(db: D1Database, month: MonthKey): Promise<Map<StatKey, StatSummary>> {
  // if D1 is unreachable the page still renders, every row as "no data yet"
  const results = await db
    .prepare(
      `SELECT m.stat, m.value, m.status, m.note, m.highlight,
              (SELECT MAX(value) FROM monthly_summaries b WHERE b.stat = m.stat) AS best
       FROM monthly_summaries m
       WHERE m.month = ?`
    )
    .bind(month)
    .all<Row>()
    .then((r) => r.results)
    .catch((error) => {
      console.error('monthly_summaries read failed', error);
      return [] as Row[];
    });

  return new Map(
    results.map((r) => [
      r.stat,
      {
        stat: r.stat,
        value: r.value,
        percent: r.best > 0 ? Math.round((r.value / r.best) * 100) : 0,
        status: r.status,
        note: r.note,
        highlight: r.highlight ? (JSON.parse(r.highlight) as Highlight) : null,
      },
    ])
  );
}
