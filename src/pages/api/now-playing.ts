/*
  how i'd build this: a tiny api route the page can poll. it asks stats.fm
  what's playing, falls back to lanyard if stats.fm is down, and if nothing
  is playing it answers with the last song instead. the answer is cached
  for 60 seconds, so a hundred visitors cost one trip to stats.fm, not a
  hundred.

  from scratch on a plain worker you'd write `export default { fetch }`,
  check the url yourself, and open the cache the same way as below.
  astro gives you the routing (this file's path is the url) and the
  Request/Response plumbing; the cache part is just the workers runtime.

  `prerender = false` is what makes this run on every request instead of
  being baked into a static file at build time.
*/
import type { APIRoute } from 'astro';
import {
  fromLanyard,
  fromStatsfm,
  type LanyardPresence,
  type NowPlaying,
  type StatsfmCurrent,
  type StatsfmRecent,
} from '../../lib/now-playing';
import { monthRange } from '../../lib/months';
import { currentSeason, seasonMonths } from '../../lib/seasons';

export const prerender = false;

const STATSFM = 'https://api.stats.fm/api/v1/users/chrisnow/streams';
const LANYARD = 'https://api.lanyard.rest/v1/users/364436773486723072';
const TTL_SECONDS = 60;

// a slow upstream shouldn't hold the page hostage
async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.json() as Promise<T>;
}

async function fromLanyardPresence(): Promise<NowPlaying | null> {
  const presence = await getJson<LanyardPresence>(LANYARD);
  const spotify = presence.data?.listening_to_spotify ? presence.data.spotify : null;
  return spotify ? { status: 'playing', track: fromLanyard(spotify), source: 'lanyard' } : null;
}

async function lookup(): Promise<NowPlaying> {
  // 1. what's playing right now
  try {
    const { item } = await getJson<StatsfmCurrent>(`${STATSFM}/current`);
    if (item?.track && item.isPlaying !== false) {
      return { status: 'playing', track: fromStatsfm(item.track), source: 'statsfm' };
    }
  } catch {
    // stats.fm is down: lanyard sees the same spotify session through discord
    try {
      const playing = await fromLanyardPresence();
      if (playing) return playing;
    } catch {
      // both down, fall through to the last played song
    }
  }

  // 2. nothing playing: the last song is still worth showing
  try {
    const { items } = await getJson<StatsfmRecent>(`${STATSFM}/recent`);
    const last = items[0];
    if (last) return { status: 'recent', track: fromStatsfm(last.track), endedAt: last.endTime, source: 'statsfm' };
  } catch {
    // nothing left to try
  }

  return { status: 'unavailable' };
}

// songs streamed so far this season, straight from stats.fm, so the listened
// row can tick up while someone's on the page (null if stats.fm doesn't answer)
async function seasonStreams(): Promise<number | null> {
  const start = monthRange(seasonMonths(currentSeason())[0]).start.getTime();
  try {
    const stats = await getJson<{ items: { count: number } }>(`${STATSFM}/stats?after=${start}&before=${Date.now()}`);
    return stats.items.count;
  } catch {
    return null;
  }
}

export const GET: APIRoute = async ({ request }) => {
  // the cache key is just the url, query strings stripped so ?t=123 can't bust it
  // a named cache, the same standard api browsers use for service workers
  const cache = await caches.open('now-playing');
  const key = new Request(new URL('/api/now-playing', request.url));

  // two different cache rules: our worker cache keeps the answer for 60
  // seconds, but browsers must never keep it. cloudflare's "browser cache
  // TTL" setting stretches a short public max-age to 4 hours on the way
  // out, which froze the card on one song, so visitors get no-store.
  const forBrowser = (res: Response) => {
    const out = new Response(res.body, res);
    out.headers.set('cache-control', 'private, no-store');
    return out;
  };

  const cached = await cache.match(key);
  if (cached) return forBrowser(cached);

  const [now, streams] = await Promise.all([lookup(), seasonStreams()]);
  const body = { ...now, seasonStreams: streams };
  const response = Response.json(body, {
    status: body.status === 'unavailable' ? 503 : 200,
    headers: { 'cache-control': `public, max-age=${TTL_SECONDS}` },
  });

  // don't remember failures, try again on the next request
  if (body.status !== 'unavailable') await cache.put(key, response.clone());

  return forBrowser(response);
};
