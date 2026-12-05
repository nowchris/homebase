/*
  how i'd build this: "was seen playing …" for the played row when i'm not
  in a game. lanyard only knows what's happening right now, but steam
  keeps a last-played time for every game i own, so the newest one is the
  answer. the page asks when it renders, and the answer is kept for 10
  minutes, so steam gets at most two requests every 10 minutes (the games
  list, then the store page for the banner).

  from scratch: one api call, a max() over a list, and the workers cache
  api to remember the result. non-steam games (tft) aren't in steam's
  list; those come from the page watching lanyard while it's open.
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
    const games = await getOwnedGames(env);
    const newest = games.reduce<(typeof games)[number] | null>(
      (best, g) => ((g.rtime_last_played ?? 0) > (best?.rtime_last_played ?? 0) ? g : best),
      null
    );
    if (!newest?.rtime_last_played) return null;

    const details = await getAppDetails(newest.appid).catch(() => null);
    const seen: LastSeen = {
      name: newest.name,
      at: new Date(newest.rtime_last_played * 1000).toISOString(),
      image: details?.image ?? headerImage(newest.appid),
      url: `https://store.steampowered.com/app/${newest.appid}`,
    };
    await cache.put(key, Response.json(seen, { headers: { 'cache-control': `max-age=${TTL_SECONDS}` } }));
    return seen;
  } catch {
    return null;
  }
}
