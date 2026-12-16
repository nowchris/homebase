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

  each stat also gets its `usual`: how much a 60 days holds at my usual
  pace, from the last year (or since tracking began, if that's sooner).
  the bars are drawn against it, with usual at the middle, so a bar only
  runs full on a stretch well past normal. drawing them against the
  bigger of this 60 days and the one before meant one of the two always
  sat at the end. a stat tracked for a few days has its pace from just
  those days, so its bar grows towards the middle as the 60 days fill.

  from scratch: three date ranges, a COUNT(*) per table per range, and a
  cache. the only stat that isn't a COUNT is played (hours, merged from
  steam and discord), which reuses the played stat's own merge.
*/
import type { StatKey } from '../stats';
import type { Highlight } from './summaries';
import { addDays, easternDay, startOfDay } from './months';
import { countStreams, countStreamsSince } from './statsfm';
import { gamesBetween, type Span } from '../stats/played/between';
import { changedBetween, changedTotals, firstChangedDay } from '../stats/changed/totals';
import { HISTORY_KEY, type History } from './rank';

export const WINDOW_DAYS = 60;
// how far back "usual" looks, in days
export const USUAL_DAYS = 365;
// where usual sits on the bar: halfway, so twice usual fills it
export const USUAL_AT = 0.5;
const TTL_SECONDS = 600;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WindowStat {
  value: number | null;    // the last 60 days; null if its source didn't answer
  previous: number | null; // the 60 days before, when there's history for it
  lastDay: number | null;  // the last 24 hours, for the "+N"
  since: string | null;    // 'YYYY-MM-DD' tracking began, when that's too recent to compare
  usual: number | null;    // a 60 days at my usual pace, what the bar is drawn against
  average: number | null;  // my 60-day average over the past year; null with under 60 days tracked
  highlight: Highlight | null;
}

export interface Windows {
  from: string; // first day of the current window, 'YYYY-MM-DD'
  to: string;   // today
  stats: Partial<Record<StatKey, WindowStat>>;
  history: History | null; // past 60-day totals the bars rank against (src/rank)
}

// a window as moments (for timestamps) and as days (for 'YYYY-MM-DD' columns)
type Range = Span;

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
    // the first day "usual" can look back to
    usualFrom: addDays(today, -(USUAL_DAYS - 1)),
    current: range(from, addDays(today, 1), now),
    previous: range(before, from),
    lastDay: { ...range(easternDay(new Date(now.getTime() - DAY_MS)), addDays(today, 1), now), start: new Date(now.getTime() - DAY_MS) },
  };
}

// an average needs a whole 60 days behind it, or it's only a projection
const averageFrom = (usual: number, fromDay: string, r: ReturnType<typeof ranges>) => (fromDay <= r.from ? usual : null);

// a 60 days at the pace of `count` things since the start of `fromDay`
function usualPace(count: number, fromDay: string, now: Date): number {
  const days = Math.max(1, (now.getTime() - startOfDay(fromDay).getTime()) / DAY_MS);
  return (count / days) * WINDOW_DAYS;
}

// the later of the year back and the day tracking began
const usualStart = (r: ReturnType<typeof ranges>, first: string | null) => (first && first > r.usualFrom ? first : r.usualFrom);

/* ── plain counts: one table, one date column ─────────────────────────── */

// what each counted stat counts. `iso` columns hold timestamps, the rest 'YYYY-MM-DD'
export const COUNTS = {
  watched: { table: 'film_watches', column: 'watched_date', iso: false, where: '1 = 1' },
  solved: { table: 'puzzles', column: 'day', iso: false, where: 'solved = 1' },
  saved: { table: 'saved_videos', column: 'added_at', iso: true, where: '1 = 1' },
} as const;

async function countStat(db: D1Database, stat: keyof typeof COUNTS, r: ReturnType<typeof ranges>, now: Date): Promise<Omit<WindowStat, 'highlight'>> {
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
  const fromDay = usualStart(r, since);
  const year = await count({ start: startOfDay(fromDay), end: now, startDay: fromDay, endDay: addDays(r.today, 1) });
  const usual = usualPace(year, fromDay, now);
  return { value, previous: comparable ? previous : null, lastDay, since: comparable ? null : since, usual, average: averageFrom(usual, fromDay, r) };
}

/* ── listened: stats.fm ───────────────────────────────────────────────── */

async function listenedStat(r: ReturnType<typeof ranges>, now: Date): Promise<Omit<WindowStat, 'highlight'>> {
  const [value, previous, lastDay, year] = await Promise.all([
    countStreamsSince(r.current.start.getTime()),
    countStreams(r.previous.start.getTime(), r.previous.end.getTime()),
    countStreamsSince(r.lastDay.start.getTime()),
    countStreams(startOfDay(r.usualFrom).getTime(), now.getTime()),
  ]);
  // stats.fm has my history back to 2011, so it can always be compared
  const usual = usualPace(year, r.usualFrom, now);
  return { value, previous, lastDay, since: null, usual, average: usual };
}

/* ── played: hours, steam + discord ───────────────────────────────────── */

export const playedMinutes = async (db: D1Database, x: Range, withSteam = true) =>
  (await gamesBetween(db, x, withSteam)).reduce((sum, g) => sum + g.minutes, 0);

async function playedStat(db: D1Database, r: ReturnType<typeof ranges>, now: Date): Promise<Omit<WindowStat, 'highlight'>> {
  const [value, previous, lastDay, oldest] = await Promise.all([
    playedMinutes(db, r.current),
    playedMinutes(db, r.previous),
    // steam only knows daily totals, so the last 24 hours come from discord sessions alone
    playedMinutes(db, r.lastDay, false),
    db.prepare('SELECT MIN(day) AS first FROM steam_snapshots').first<{ first: string | null }>(),
  ]);
  const since = oldest?.first ?? null;
  const comparable = since !== null && since <= r.previous.startDay;
  const fromDay = usualStart(r, since);
  const year = await playedMinutes(db, { start: startOfDay(fromDay), end: now, startDay: fromDay, endDay: addDays(r.today, 1) });
  const hours = (m: number) => Math.round(m / 60);
  const usual = usualPace(year / 60, fromDay, now);
  return {
    value: hours(value),
    previous: comparable ? hours(previous) : null,
    lastDay: hours(lastDay),
    since: comparable ? null : since,
    usual,
    average: averageFrom(usual, fromDay, r),
  };
}

/* ── changed: files i committed to, from my laptop ─────────────────────── */

async function changedStat(db: D1Database, r: ReturnType<typeof ranges>): Promise<WindowStat> {
  const [current, previous, today, since] = await Promise.all([
    changedBetween(db, r.current.startDay, r.current.endDay),
    changedBetween(db, r.previous.startDay, r.previous.endDay),
    changedBetween(db, r.today, r.current.endDay),
    firstChangedDay(db),
  ]);
  // an empty table means the job hasn't run, which isn't the same as 0 files
  if (!since) return { ...failed(), highlight: null };
  const comparable = since <= r.previous.startDay;
  // one stretch ending each week, as far back as a whole one fits in the year
  const ends = [];
  for (let back = 0; back <= USUAL_DAYS - WINDOW_DAYS; back += 7) ends.push(addDays(r.today, -back));
  const past = Object.values(await changedTotals(db, ends, WINDOW_DAYS));
  return {
    value: current.files,
    previous: comparable ? previous.files : null,
    lastDay: today.files,
    since: comparable ? null : since,
    usual: null, // distinct files don't add up into a pace
    average: past.length ? past.reduce((a, b) => a + b, 0) / past.length : null,
    highlight: {
      kicker: '', // the title says it all
      title: `That’s ${current.lines.toLocaleString('en-US')} lines changed`,
      sub: `Last ${WINDOW_DAYS} days`,
      meta: 'lockfiles and builds left out',
      image: null,
      url: null,
    },
  };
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

const failed = (): Omit<WindowStat, 'highlight'> => ({ value: null, previous: null, lastDay: null, since: null, usual: null, average: null });

export async function getWindows(env: Env, now = new Date()): Promise<Windows> {
  const cache = await caches.open('windows');
  const key = new Request('https://cache.local/windows');
  const hit = await cache.match(key);
  if (hit) return (await hit.json()) as Windows;

  const r = ranges(now);
  const db = env.DB;
  // one source failing (stats.fm down) blanks that row, not the page
  const safe = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
  const [listened, watched, played, solved, saved, changed, cards] = await Promise.all([
    safe(listenedStat(r, now), failed()),
    safe(countStat(db, 'watched', r, now), failed()),
    safe(playedStat(db, r, now), failed()),
    safe(countStat(db, 'solved', r, now), failed()),
    safe(countStat(db, 'saved', r, now), failed()),
    safe(changedStat(db, r), { ...failed(), highlight: null }),
    safe(highlights(db, r.from.slice(0, 7)), new Map<StatKey, Highlight>()),
  ]);
  const history = await safe(
    db.prepare('SELECT value FROM app_state WHERE key = ?').bind(HISTORY_KEY).first<{ value: string }>().then((row) => (row ? (JSON.parse(row.value) as History) : null)),
    null
  );

  const counted = { listened, watched, played, solved, saved, changed };
  const stats: Windows['stats'] = {};
  for (const [stat, w] of Object.entries(counted) as [StatKey, Omit<WindowStat, 'highlight'> & { highlight?: Highlight | null }][]) {
    stats[stat] = { ...w, highlight: w.highlight ?? cards.get(stat) ?? null };
  }
  const windows: Windows = { from: r.from, to: r.today, stats, history };

  // a failed source isn't cached, so the next visit tries it again
  const complete = Object.values(counted).every((w) => w.value !== null);
  if (complete) await cache.put(key, Response.json(windows, { headers: { 'cache-control': `max-age=${TTL_SECONDS}` } }));
  return windows;
}
