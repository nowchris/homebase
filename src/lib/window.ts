/*
  how i'd build this: the home page's numbers are "the last 60 days",
  compared with the 60 days before that. both windows are counted on
  request from the raw tables (one small count each), plus a third
  window, the last 24 hours, for the "+N" each row pops. the answer is
  kept for 10 minutes, so a busy page costs the same as a quiet one.

  days are new york days: the window starts at midnight eastern, 59 days
  before today, and runs to now.

  a stat that only started being tracked recently (played: steam
  snapshots begin dec 2) has nothing to compare against yet, so it gets
  `since` instead of `previous`, and the page says "tracking since dec 2"
  rather than inventing a percentage. that's worked out from each stat's
  oldest data, so it flips over on its own once there's enough history.

  from scratch: three date ranges, a COUNT(*) per table per range, and a
  cache. the only stat that isn't a COUNT is played (hours, merged from
  steam and discord), which reuses the played stat's own merge.
*/
import type { StatKey } from '../stats';
import type { Highlight } from './summaries';
import { addDays, easternDay, startOfDay } from './months';
import { countStreams, countStreamsSince } from './statsfm-count';
import { mergeGames, type Snapshot } from '../stats/played/summarize';
import { sessionMinutesBetween } from '../stats/played/collector';

export const WINDOW_DAYS = 60;
const TTL_SECONDS = 600;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WindowStat {
  value: number | null;    // the last 60 days; null if its source didn't answer
  previous: number | null; // the 60 days before, when there's history for it
  lastDay: number | null;  // the last 24 hours, for the "+N"
  since: string | null;    // 'YYYY-MM-DD' tracking began, when that's too recent to compare
  highlight: Highlight | null;
}

export interface Windows {
  from: string; // first day of the current window, 'YYYY-MM-DD'
  to: string;   // today
  stats: Partial<Record<StatKey, WindowStat>>;
}

interface Range {
  start: Date; // inclusive
  end: Date;   // exclusive
  startDay: string;
  endDay: string; // exclusive
}

function ranges(now: Date) {
  const today = easternDay(now);
  const from = addDays(today, -(WINDOW_DAYS - 1));
  const before = addDays(from, -WINDOW_DAYS);
  const range = (startDay: string, endDay: string, end?: Date): Range => ({
    start: startOfDay(startDay),
    end: end ?? startOfDay(endDay),
    startDay,
    endDay,
  });
  return {
    today,
    from,
    current: range(from, addDays(today, 1), now),
    previous: range(before, from),
    lastDay: { ...range(easternDay(new Date(now.getTime() - DAY_MS)), addDays(today, 1), now), start: new Date(now.getTime() - DAY_MS) },
  };
}

/* ── plain counts: one table, one date column ─────────────────────────── */

// what each counted stat counts. `iso` columns hold timestamps, the rest 'YYYY-MM-DD'
const COUNTS = {
  watched: { table: 'film_watches', column: 'watched_date', iso: false, where: '1 = 1' },
  solved: { table: 'puzzles', column: 'day', iso: false, where: 'solved = 1' },
  saved: { table: 'saved_videos', column: 'added_at', iso: true, where: '1 = 1' },
  wished: { table: 'steam_wishlist', column: 'added_at', iso: true, where: '1 = 1' },
} as const;

async function countStat(db: D1Database, stat: keyof typeof COUNTS, r: ReturnType<typeof ranges>): Promise<Omit<WindowStat, 'highlight'>> {
  const { table, column, iso, where } = COUNTS[stat];
  const bounds = (x: Range) => (iso ? [x.start.toISOString(), x.end.toISOString()] : [x.startDay, x.endDay]);
  const count = (x: Range) =>
    db
      .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where} AND ${column} >= ? AND ${column} < ?`)
      .bind(...bounds(x))
      .first<{ n: number }>()
      .then((row) => row?.n ?? 0);
  const [value, previous, lastDay, oldest] = await Promise.all([
    count(r.current),
    count(r.previous),
    count(r.lastDay),
    db.prepare(`SELECT MIN(${column}) AS first FROM ${table}`).first<{ first: string | null }>(),
  ]);
  const since = oldest?.first ? oldest.first.slice(0, 10) : null;
  const comparable = since !== null && since <= r.previous.startDay;
  return { value, previous: comparable ? previous : null, lastDay, since: comparable ? null : since };
}

/* ── listened: stats.fm ───────────────────────────────────────────────── */

async function listenedStat(r: ReturnType<typeof ranges>): Promise<Omit<WindowStat, 'highlight'>> {
  const [value, previous, lastDay] = await Promise.all([
    countStreamsSince(r.current.start.getTime()),
    countStreams(r.previous.start.getTime(), r.previous.end.getTime()),
    countStreamsSince(r.lastDay.start.getTime()),
  ]);
  // stats.fm has my history back to 2011, so it can always be compared
  return { value, previous, lastDay, since: null };
}

/* ── played: hours, steam + discord ───────────────────────────────────── */

async function playedMinutes(db: D1Database, x: Range, withSteam: boolean): Promise<number> {
  const snapshot = (sql: string) =>
    db
      .prepare(sql)
      .bind(x.startDay, x.endDay)
      .first<{ day: string | null }>()
      .then((row) => (row?.day ? db.prepare('SELECT * FROM steam_snapshots WHERE day = ?').bind(row.day).all<Snapshot>() : null))
      .then((res) => res?.results ?? []);
  const [start, end, sessions] = await Promise.all([
    // steam: the first snapshot in the range, and the last one up to its end (snapshots land just after midnight)
    // (both inside the range, so a range with no snapshot of its own never borrows another's)
    withSteam ? snapshot('SELECT MIN(day) AS day FROM steam_snapshots WHERE day >= ? AND day <= ?') : [],
    withSteam ? snapshot('SELECT MAX(day) AS day FROM steam_snapshots WHERE day >= ? AND day <= ?') : [],
    // sessions failing (say, the table isn't there yet) still leaves steam's hours
    sessionMinutesBetween(db, x.start, x.end).catch(() => []),
  ]);
  return mergeGames(start, end, sessions).reduce((sum, g) => sum + g.minutes, 0);
}

async function playedStat(db: D1Database, r: ReturnType<typeof ranges>): Promise<Omit<WindowStat, 'highlight'>> {
  const [value, previous, lastDay, oldest] = await Promise.all([
    playedMinutes(db, r.current, true),
    playedMinutes(db, r.previous, true),
    // steam only knows daily totals, so the last 24 hours come from discord sessions alone
    playedMinutes(db, r.lastDay, false),
    db.prepare('SELECT MIN(day) AS first FROM steam_snapshots').first<{ first: string | null }>(),
  ]);
  const since = oldest?.first ?? null;
  const comparable = since !== null && since <= r.previous.startDay;
  const hours = (m: number) => Math.round(m / 60);
  return { value: hours(value), previous: comparable ? hours(previous) : null, lastDay: hours(lastDay), since: comparable ? null : since };
}

/* ── highlights: the newest one each stat's collector wrote ───────────── */

async function highlights(db: D1Database, fromMonth: string): Promise<Map<StatKey, Highlight>> {
  const { results } = await db
    .prepare('SELECT stat, highlight FROM monthly_summaries WHERE highlight IS NOT NULL AND month >= ? ORDER BY month DESC')
    .bind(fromMonth)
    .all<{ stat: StatKey; highlight: string }>();
  const out = new Map<StatKey, Highlight>();
  for (const row of results) if (!out.has(row.stat)) out.set(row.stat, JSON.parse(row.highlight) as Highlight);
  return out;
}

/* ── all of it, cached ─────────────────────────────────────────────────── */

const failed = (): Omit<WindowStat, 'highlight'> => ({ value: null, previous: null, lastDay: null, since: null });

export async function getWindows(env: Env, now = new Date()): Promise<Windows> {
  const cache = await caches.open('windows');
  const key = new Request('https://cache.local/windows');
  const hit = await cache.match(key);
  if (hit) return (await hit.json()) as Windows;

  const r = ranges(now);
  const db = env.DB;
  // one source failing (stats.fm down) blanks that row, not the page
  const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
  const [listened, watched, played, solved, saved, wished, cards] = await Promise.all([
    safe(listenedStat(r), failed()),
    safe(countStat(db, 'watched', r), failed()),
    safe(playedStat(db, r), failed()),
    safe(countStat(db, 'solved', r), failed()),
    safe(countStat(db, 'saved', r), failed()),
    safe(countStat(db, 'wished', r), failed()),
    safe(highlights(db, r.from.slice(0, 7)), new Map<StatKey, Highlight>()),
  ]);

  const counted = { listened, watched, played, solved, saved, wished };
  const stats: Windows['stats'] = {};
  for (const [stat, w] of Object.entries(counted) as [StatKey, Omit<WindowStat, 'highlight'>][]) {
    stats[stat] = { ...w, highlight: cards.get(stat) ?? null };
  }
  const windows: Windows = { from: r.from, to: r.today, stats };

  // a failed source isn't cached, so the next visit tries it again
  const complete = Object.values(counted).every((w) => w.value !== null);
  if (complete) await cache.put(key, Response.json(windows, { headers: { 'cache-control': `max-age=${TTL_SECONDS}` } }));
  return windows;
}
