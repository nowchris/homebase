/*
  how i'd build this: the one place the public site reads from D1.
  collectors write one summary row per stat per month; this reads them
  back either for one month (the api) or added up by season (the home
  page). the percent on each row ("62% of my busiest season") is worked
  out here rather than stored, so it can't go stale.

  only monthly_summaries and daily_totals are read. the raw tables stay
  private to the collectors.
*/
import type { StatKey } from '../stats';
import type { MonthKey } from './months';
import { seasonOf, type SeasonKey } from './seasons';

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

export interface SeasonSummary extends StatSummary {
  delta: number | null; // change since yesterday's total, null if there's nothing to compare
}

interface MonthRow {
  month: string;
  stat: StatKey;
  value: number;
  status: 'ready' | 'approx';
  note: string | null;
  highlight: string | null;
}

// a season = its months added up. months a stat wasn't tracked simply aren't there.
// live: fresher totals for this season from elsewhere (listened, from stats.fm),
// used when they're ahead of what the collectors have stored
export async function getSeasonSummaries(
  db: D1Database,
  season: SeasonKey,
  today: string,
  live: Partial<Record<StatKey, number | null>> = {}
): Promise<Map<StatKey, SeasonSummary>> {
  let rows: MonthRow[] = [];
  let before = new Map<StatKey, number>();
  try {
    const [months, totals] = await Promise.all([
      db.prepare('SELECT month, stat, value, status, note, highlight FROM monthly_summaries ORDER BY month').all<MonthRow>(),
      db
        .prepare(
          `SELECT d.stat, d.value FROM daily_totals d
           WHERE d.season = ? AND d.day = (SELECT MAX(day) FROM daily_totals WHERE stat = d.stat AND season = ? AND day < ?)`
        )
        .bind(season, season, today)
        .all<{ stat: StatKey; value: number }>(),
    ]);
    rows = months.results;
    before = new Map(totals.results.map((t) => [t.stat, t.value]));
  } catch (error) {
    console.error('season read failed', error);
  }

  // every stat's total per season, to find each stat's busiest season
  const bySeason = new Map<string, number>();
  for (const r of rows) {
    const key = `${r.stat}|${seasonOf(r.month)}`;
    bySeason.set(key, (bySeason.get(key) ?? 0) + r.value);
  }
  const best = new Map<StatKey, number>();
  for (const [key, total] of bySeason) {
    const stat = key.split('|')[0] as StatKey;
    best.set(stat, Math.max(best.get(stat) ?? 0, total));
  }

  const out = new Map<StatKey, SeasonSummary>();
  for (const r of rows.filter((r) => seasonOf(r.month) === season)) {
    const prev = out.get(r.stat);
    const value = (prev?.value ?? 0) + r.value;
    // rows come oldest month first, so a later month's highlight and note win
    out.set(r.stat, {
      stat: r.stat,
      value,
      percent: 0,
      status: prev?.status === 'approx' || r.status === 'approx' ? 'approx' : 'ready',
      note: r.note ?? prev?.note ?? null,
      highlight: r.highlight ? (JSON.parse(r.highlight) as Highlight) : (prev?.highlight ?? null),
      delta: null,
    });
  }
  for (const s of out.values()) {
    const fresh = live[s.stat];
    if (typeof fresh === 'number' && fresh > s.value) s.value = fresh;
    const top = Math.max(best.get(s.stat) ?? 0, s.value);
    s.percent = top > 0 ? Math.round((s.value / top) * 100) : 0;
    const was = before.get(s.stat);
    s.delta = was === undefined ? null : s.value - was;
  }
  return out;
}
