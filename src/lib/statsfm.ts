/*
  how i'd build this: everything the site asks stats.fm goes through
  `statsfm()`, so the profile and the api root live in one place
  (stats/listened/knobs.ts).

  counting my streams between two moments is the one tricky question.
  the count endpoint lags (it catches up in batches, sometimes half an
  hour behind), but the recent list is live and holds the last 50 songs.
  so for a range that runs up to now: take the count up to the oldest
  song in that list, which has long since caught up, and add every song
  in the list after it. a range that ended a while ago just asks the
  count, since that part has caught up.

  the imports end in .ts so scripts/backfill-listened.ts can run this
  with plain node.
*/
import { getJson } from './http.ts';
import type { StatsfmRecent } from './now-playing.ts';
import { STATSFM_API, STATSFM_USER, TIMEOUT_MS } from '../stats/listened/knobs.ts';

// GET /users/<me><path>
export function statsfm<T>(path: string, timeoutMs = TIMEOUT_MS): Promise<T> {
  return getJson<T>(`${STATSFM_API}/users/${STATSFM_USER}${path}`, `stats.fm ${path.split('?')[0]}`, timeoutMs);
}

// the page waits on these, so they give up sooner than the nightly job
const COUNT_TIMEOUT_MS = 3000;

// streams in [after, before), ms timestamps
export async function countStreams(after: number, before: number): Promise<number> {
  const stats = await statsfm<{ items: { count: number } }>(`/streams/stats?after=${after}&before=${before}`, COUNT_TIMEOUT_MS);
  return stats.items.count;
}

// streams from `after` up to this moment, without the count's lag
export async function countStreamsSince(after: number): Promise<number> {
  const { items } = await statsfm<StatsfmRecent>('/streams/recent?limit=50', COUNT_TIMEOUT_MS);
  const ends = items.map((r) => Date.parse(r.endTime)).filter((t) => t >= after);
  if (ends.length < 2) return countStreams(after, Date.now());
  // cut just after the oldest song, so stats.fm counts it and the list doesn't count it twice
  const cut = Math.min(...ends) + 1;
  return (await countStreams(after, cut)) + ends.filter((t) => t >= cut).length;
}
