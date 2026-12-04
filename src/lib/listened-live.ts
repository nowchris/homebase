/*
  how i'd build this: the nightly collector only knows yesterday, so the
  listened row on a fresh page load would be up to a day behind. this asks
  stats.fm for the season's real count when the page renders, and keeps
  the answer for 10 minutes so busy traffic still costs stats.fm at most
  two calls every 10 minutes.

  stats.fm's count endpoint lags (it catches up in batches, sometimes half
  an hour behind), but its recent list is live and holds the last 50
  songs. so: take the count up to the oldest song in that list, which has
  long since caught up, and add every song in the list after it.

  from scratch it's the same: two fetches, a bit of arithmetic, and the
  workers cache api to remember the result.
*/
import type { StatsfmRecent } from './now-playing';
import { monthRange } from './months';
import { seasonMonths, type SeasonKey } from './seasons';

const STATSFM = 'https://api.stats.fm/api/v1/users/chrisnow/streams';
const TTL_SECONDS = 600;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json() as Promise<T>;
}

async function countSince(start: number): Promise<number> {
  const count = async (before: number) =>
    (await getJson<{ items: { count: number } }>(`${STATSFM}/stats?after=${start}&before=${before}`)).items.count;

  const { items } = await getJson<StatsfmRecent>(`${STATSFM}/recent?limit=50`);
  const ends = items.map((r) => Date.parse(r.endTime)).filter((t) => t >= start);
  if (ends.length < 2) return count(Date.now());
  // cut just after the oldest song, so stats.fm counts it and the list doesn't count it twice
  const cut = Math.min(...ends) + 1;
  return (await count(cut)) + ends.filter((t) => t >= cut).length;
}

// songs so far this season, or null if stats.fm doesn't answer (the page falls back to the nightly number)
export async function listenedSoFar(season: SeasonKey): Promise<number | null> {
  const cache = await caches.open('listened-live');
  const key = new Request(`https://cache.local/listened/${season}`);
  const hit = await cache.match(key);
  if (hit) return Number(await hit.text());

  try {
    const start = monthRange(seasonMonths(season)[0]).start.getTime();
    const total = await countSince(start);
    await cache.put(key, new Response(String(total), { headers: { 'cache-control': `max-age=${TTL_SECONDS}` } }));
    return total;
  } catch {
    return null;
  }
}
