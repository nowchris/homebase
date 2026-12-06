/*
  how i'd build this: the one place the public site reads from D1.
  collectors write one summary row per stat per month; this reads one
  month of them back for /api/activity. (the home page's 60-day numbers
  come from lib/window.ts.)
*/
import type { StatKey } from '../stats';
import type { MonthKey } from './months';

export interface Highlight {
  kicker: string;
  title: string;
  sub: string;
  meta: string;
  image: string | null;
  url?: string | null; // where the card's title links to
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
  // if D1 is missing or unreachable the page still renders, every row as "no data yet"
  let results: Row[] = [];
  try {
    const query = await db
      .prepare(
        `SELECT m.stat, m.value, m.status, m.note, m.highlight,
                (SELECT MAX(value) FROM monthly_summaries b WHERE b.stat = m.stat) AS best
         FROM monthly_summaries m
         WHERE m.month = ?`
      )
      .bind(month)
      .all<Row>();
    results = query.results;
  } catch (error) {
    console.error('monthly_summaries read failed', error);
  }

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
