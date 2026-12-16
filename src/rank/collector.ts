/*
  how i'd build this: once a night, work out the past 60-day totals the
  home page ranks against (see src/lib/rank.ts) and keep them in
  app_state under one key.

  the counted stats (watched, solved, saved, changed) are cheap: one query
  each for a daily count over the whole year, then every 60-day total is
  a sum in code. listened (stats.fm) and played (steam + discord) cost a
  lookup per total, so they fill in a few each night, newest first, and
  keep the ones they already have. a past total doesn't change, except
  for the last day or two of late rows, so those are always redone.

  a 60 days that starts before a stat was tracked isn't a fair stretch to
  compare with, so it's left out; a newly tracked stat gets its history
  as the weeks go by.

  from scratch: a nightly job that writes a small json blob of numbers.
*/
import type { Collector } from '../collectors';
import { dailyAt } from '../collectors/schedule';
import type { StatKey } from '../stats';
import { addDays, easternDay, startOfDay } from '../lib/months';
import { countStreams } from '../lib/statsfm';
import { HISTORY_KEY, targetDays, type History } from '../lib/rank';
import { COUNTS, playedMinutes, WINDOW_DAYS } from '../lib/window';
import { changedTotals } from '../stats/changed/totals';
import { LISTENED_PER_RUN, PLAYED_PER_RUN, RUN_HOUR, RUN_MINUTE } from './knobs';

// a past total can still move while its last days take in late rows
const REDO_NEWEST = 2;

// the 60 days that end on `day`
const windowEnding = (day: string) => {
  const startDay = addDays(day, -(WINDOW_DAYS - 1));
  const endDay = addDays(day, 1);
  return { start: startOfDay(startDay), end: startOfDay(endDay), startDay, endDay };
};

// every target day whose 60 days began after tracking did (none, if
// nothing's been tracked yet)
const tracked = (days: string[], since: string | null) =>
  since ? days.filter((day) => addDays(day, -(WINDOW_DAYS - 1)) >= since) : [];

/* ── counted stats: one daily count, summed into 60-day totals ─────────── */

async function countedTotals(db: D1Database, stat: keyof typeof COUNTS, days: string[]): Promise<Record<string, number>> {
  const { table, column, iso, where } = COUNTS[stat];
  // timestamps are put on new york's day (standard time: off by an hour
  // in summer, which only moves a late-night row a day over)
  const dayOf = iso ? `date(${column}, '-5 hours')` : column;
  const oldestNeeded = addDays(days[days.length - 1], -(WINDOW_DAYS - 1));
  const [{ results }, first] = await Promise.all([
    db
      .prepare(`SELECT ${dayOf} AS day, COUNT(*) AS n FROM ${table} WHERE ${where} AND ${dayOf} >= ? GROUP BY 1`)
      .bind(oldestNeeded)
      .all<{ day: string; n: number }>(),
    db.prepare(`SELECT MIN(${dayOf}) AS day FROM ${table}`).first<{ day: string | null }>(),
  ]);
  const perDay = new Map(results.map((r) => [r.day, r.n]));
  const totals: Record<string, number> = {};
  for (const day of tracked(days, first?.day ?? null)) {
    let sum = 0;
    for (let back = 0; back < WINDOW_DAYS; back++) sum += perDay.get(addDays(day, -back)) ?? 0;
    totals[day] = sum;
  }
  return totals;
}

/* ── listened and played: a lookup per total, a few a night ────────────── */

async function fillIn(
  have: Record<string, number> | undefined,
  days: string[],
  perRun: number,
  total: (day: string) => Promise<number>
): Promise<Record<string, number>> {
  const kept: Record<string, number> = {};
  for (const day of days) if (have?.[day] !== undefined) kept[day] = have[day];
  const redo = new Set(days.slice(0, REDO_NEWEST));
  const todo = days.filter((day) => kept[day] === undefined || redo.has(day)).slice(0, perRun + REDO_NEWEST);
  // one after another: stats.fm doesn't need ten requests at once
  for (const day of todo) kept[day] = await total(day);
  return kept;
}

/* ── the run ───────────────────────────────────────────────────────────── */

export const ranks: Collector = {
  name: 'ranks',
  due: dailyAt(RUN_HOUR, RUN_MINUTE),
  async run(env, now) {
    const db = env.DB;
    const days = targetDays(easternDay(now));
    const row = await db.prepare('SELECT value FROM app_state WHERE key = ?').bind(HISTORY_KEY).first<{ value: string }>();
    const before: History = row ? JSON.parse(row.value) : {};

    const steamSince = await db.prepare('SELECT MIN(day) AS day FROM steam_snapshots').first<{ day: string | null }>();
    const counted = ['watched', 'solved', 'saved'] as const;
    // one source failing (stats.fm down) keeps that stat's history as it was
    const keep = (stat: StatKey, p: Promise<Record<string, number>>) => p.catch(() => before[stat] ?? {});
    const [listened, played, changed, ...rest] = await Promise.all([
      keep('listened', fillIn(before.listened, days, LISTENED_PER_RUN, (day) => {
        const w = windowEnding(day);
        return countStreams(w.start.getTime(), w.end.getTime());
      })),
      keep('played', fillIn(before.played, tracked(days, steamSince?.day ?? null), PLAYED_PER_RUN, async (day) =>
        Math.round((await playedMinutes(db, windowEnding(day))) / 60)
      )),
      keep('changed', changedTotals(db, days, WINDOW_DAYS)),
      ...counted.map((stat) => keep(stat, countedTotals(db, stat, days))),
    ]);

    const history: History = { listened, played, changed };
    counted.forEach((stat, i) => (history[stat as StatKey] = rest[i]));

    await db
      .prepare(
        `INSERT INTO app_state (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      )
      .bind(HISTORY_KEY, JSON.stringify(history), now.toISOString())
      .run();
    return Object.values(history).reduce((n, byDay) => n + Object.keys(byDay ?? {}).length, 0);
  },
};
