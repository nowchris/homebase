/*
  how i'd build this: two questions for stats.fm, one function each.
    1. how many songs did i stream in this month?  -> /streams/stats
    2. which song did i play most, and how often?  -> /top/tracks
  both take `after` and `before` in milliseconds, so a month is just
  monthRange(month) turned into two numbers. they return plain data and
  throw if stats.fm doesn't answer; the collector logs the error.

  from scratch this is two fetches and picking a field out of each
  answer. the trick worth remembering: stats.fm answers /streams/stats
  with a whole stats object, and the count you want is items.count.

  the imports end in .ts so scripts/backfill-listened.ts can run these
  same functions with plain node, outside the site.
*/
import type { MonthKey } from '../../lib/months.ts';
import { monthRange } from '../../lib/months.ts';
import { fromStatsfm } from '../../lib/now-playing.ts';
import { STATSFM_API, STATSFM_USER, TIMEOUT_MS } from './knobs.ts';

export interface TopTrack {
  name: string;
  artists: string[];
  plays: number;
  image: string | null;
  url: string | null;
}

// "?after=...&before=..." for a month, in the milliseconds stats.fm expects
function monthQuery(month: MonthKey) {
  const { start, end } = monthRange(month);
  return `after=${start.getTime()}&before=${end.getTime()}`;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${STATSFM_API}/users/${STATSFM_USER}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`stats.fm ${path.split('?')[0]} answered ${res.status}`);
  return (await res.json()) as T;
}

export async function fetchMonthStreams(month: MonthKey): Promise<number> {
  const stats = await getJson<{ items: { count: number } }>(`/streams/stats?${monthQuery(month)}`);
  return stats.items.count;
}

export async function fetchTopTrack(month: MonthKey): Promise<TopTrack | null> {
  const top = await getJson<{ items: { streams: number; track: Parameters<typeof fromStatsfm>[0] }[] }>(
    `/top/tracks?${monthQuery(month)}&limit=1`
  );
  const first = top.items[0];
  if (!first) return null; // a month with no streams has no top song
  return { ...fromStatsfm(first.track), plays: first.streams };
}
