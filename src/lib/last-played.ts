/*
  how i'd build this: "was seen playing …" for the played row when i'm not
  in a game. lanyard only knows what's happening right now, but steam
  keeps a last-played time for every game i own, so the newest one is the
  answer. the page asks when it renders, and the answer is kept for 10
  minutes, so steam gets at most two requests every 10 minutes (the games
  list, then the store page for the banner).

  discord sessions (play_sessions) cover games steam doesn't know (tft),
  so the newest finished session is checked too, and whichever is more
  recent wins.

  from scratch: one api call, one query, a max() over the two, and the
  workers cache api to remember the result.
*/
import { getAppDetails, getOwnedGames, headerImage } from './steam';

const TTL_SECONDS = 600;

export interface LastSeen {
  name: string;
  at: string; // ISO time it was last played
  image: string | null;
  url: string | null;
}

export async function lastPlayed(env: Env): Promise<LastSeen | null> {
  const cache = await caches.open('last-played');
  const key = new Request('https://cache.local/last-played');
  const hit = await cache.match(key);
  if (hit) return (await hit.json()) as LastSeen | null;

  try {
    const [fromSteam, fromDiscord] = await Promise.all([newestSteamGame(env).catch(() => null), newestSession(env.DB)]);
    const seen = [fromSteam, fromDiscord].filter((g) => g !== null).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null;
    if (seen) await cache.put(key, Response.json(seen, { headers: { 'cache-control': `max-age=${TTL_SECONDS}` } }));
    return seen;
  } catch {
    return null;
  }
}

async function newestSteamGame(env: Env): Promise<LastSeen | null> {
  const games = await getOwnedGames(env);
  const newest = games.reduce<(typeof games)[number] | null>(
    (best, g) => ((g.rtime_last_played ?? 0) > (best?.rtime_last_played ?? 0) ? g : best),
    null
  );
  if (!newest?.rtime_last_played) return null;
  const details = await getAppDetails(newest.appid).catch(() => null);
  return {
    name: newest.name,
    at: new Date(newest.rtime_last_played * 1000).toISOString(),
    image: details?.image ?? headerImage(newest.appid),
    url: `https://store.steampowered.com/app/${newest.appid}`,
  };
}

async function newestSession(db: D1Database): Promise<LastSeen | null> {
  const row = await db
    .prepare('SELECT game, image, ended_at FROM play_sessions WHERE ended_at IS NOT NULL ORDER BY ended_at DESC LIMIT 1')
    .first<{ game: string; image: string | null; ended_at: string }>()
    .catch(() => null);
  return row ? { name: row.game, at: row.ended_at, image: row.image, url: null } : null;
}
