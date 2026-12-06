/*
  how i'd build this: counting my streams between two moments with
  stats.fm. its count endpoint lags (it catches up in batches, sometimes
  half an hour behind), but its recent list is live and holds the last 50
  songs. so for a range that runs up to now: take the count up to the
  oldest song in that list, which has long since caught up, and add every
  song in the list after it. a range that ended a while ago just asks the
  count, since that part has caught up.
*/
import type { StatsfmRecent } from './now-playing';

const STATSFM = 'https://api.stats.fm/api/v1/users/chrisnow/streams';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json() as Promise<T>;
}

// streams in [after, before), ms timestamps
export async function countStreams(after: number, before: number): Promise<number> {
  return (await getJson<{ items: { count: number } }>(`${STATSFM}/stats?after=${after}&before=${before}`)).items.count;
}

// streams from `after` up to this moment, without the count's lag
export async function countStreamsSince(after: number): Promise<number> {
  const { items } = await getJson<StatsfmRecent>(`${STATSFM}/recent?limit=50`);
  const ends = items.map((r) => Date.parse(r.endTime)).filter((t) => t >= after);
  if (ends.length < 2) return countStreams(after, Date.now());
  // cut just after the oldest song, so stats.fm counts it and the list doesn't count it twice
  const cut = Math.min(...ends) + 1;
  return (await countStreams(after, cut)) + ends.filter((t) => t >= cut).length;
}
