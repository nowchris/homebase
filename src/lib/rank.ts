/*
  how i'd build this: each bar on the home page is a rank. this 60 days
  is lined up against every 60 days in my past year (one ending each day
  for the last two weeks, then one a week before that), and the bar is
  how many of them it beats. a full bar is my busiest stretch of the
  year, an empty one my quietest, and every row means the same thing, so
  the six bars can be read against each other even though one counts
  songs and another films.

  the past totals are worked out once a night by src/rank/collector.ts
  and kept in app_state, since a year of them would be too many lookups
  for a page view. this file is the reading side: the rank, and the few
  words beside the bar.

  from scratch: a sorted list of past totals, and "what share of them is
  below this one". the words are a lookup on that share.
*/
import type { StatKey } from '../stats';
import { addDays } from './months';

// where the past totals live in app_state
export const HISTORY_KEY = 'rank_history';

// past totals by stat, keyed by the last day of their 60 days ('YYYY-MM-DD')
export type History = Partial<Record<StatKey, Record<string, number>>>;

// how far back the comparison goes, and how many past stretches a rank
// needs before it means anything (fewer than this and the row says
// "tracking since" instead)
export const RANK_DAYS = 365;
export const MIN_SAMPLES = 8;
// every day for the last two weeks (so "a week ago" is always there),
// then one stretch a week back to a year
const DAILY_FOR = 14;
const WEEKLY_EVERY = 7;

// the days whose 60 days get a past total, newest first
export function targetDays(today: string): string[] {
  const days: string[] = [];
  for (let back = 1; back <= DAILY_FOR; back++) days.push(addDays(today, -back));
  for (let back = DAILY_FOR + WEEKLY_EVERY; back <= RANK_DAYS; back += WEEKLY_EVERY) days.push(addDays(today, -back));
  return days;
}

// a share from 0 to 100: the stretches below, plus half of any that tie
export function rankOf(value: number, samples: number[]): number {
  if (!samples.length) return 0;
  const below = samples.filter((s) => s < value).length;
  const ties = samples.filter((s) => s === value).length;
  return ((below + ties / 2) / samples.length) * 100;
}

/*
  the words beside the bar. the ends get their own lines (a new high, a
  new low, nothing at all), the middle gets a plain read of the rank.
  first match wins. until the history covers a year, "of the year"
  would overclaim, so those lines say "yet" and "so far" instead
*/
export const EMPTY = 'running on empty';

export function describe(value: number, rank: number, samples: number[], fullYear: boolean): string {
  if (value === 0) return EMPTY;
  if (value > Math.max(...samples)) return fullYear ? 'a new high for the year' : 'the highest yet';
  if (value < Math.min(...samples)) return fullYear ? 'a new low for the year' : 'the lowest yet';
  if (rank >= 90) return `top ${Math.max(Math.ceil((100 - rank) / 5) * 5, 5)}% ${fullYear ? 'of the year' : 'so far'}`;
  if (rank >= 65) return 'busier than usual';
  if (rank >= 35) return 'about usual';
  if (rank >= 15) return 'a little quiet';
  return 'running low';
}

// a history reaching back this far counts as the year (the weekly
// stretches land a few days short of a full 365)
const NEARLY_A_YEAR = RANK_DAYS - WEEKLY_EVERY;

// the past totals for one stat, the one from a week ago, and whether they reach back a year
export function samplesFor(history: History | null, stat: StatKey, today: string) {
  const byDay = history?.[stat] ?? {};
  const days = Object.keys(byDay).sort();
  return {
    samples: Object.values(byDay),
    weekAgo: byDay[addDays(today, -7)] ?? null,
    fullYear: days.length > 0 && days[0] <= addDays(today, -NEARLY_A_YEAR),
  };
}
