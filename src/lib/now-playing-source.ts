/*
  how i'd build this: where "what's playing" comes from, shared by the
  /api/now-playing route (the page's poll) and the home page's first
  render, so the intro sentence has a song in it before the first poll.
  it asks stats.fm, falls back to lanyard if stats.fm is down, and if
  nothing is playing it answers with the last song instead. the answer is
  cached for 60 seconds, so a hundred visitors cost one trip to stats.fm.
*/
import { getJson } from './http';
import { statsfm } from './statsfm';
import { LANYARD_URL } from './presence/knobs';
import { fromLanyard, fromStatsfm, type LanyardPresence, type NowPlaying, type StatsfmCurrent, type StatsfmRecent } from './now-playing';

const TTL_SECONDS = 60;
// a slow upstream shouldn't hold the page hostage
const TIMEOUT_MS = 4000;
// how many recent songs the intro can choose from
const RECENT_POOL = 5;

async function fromLanyardPresence(): Promise<NowPlaying | null> {
  const presence = await getJson<LanyardPresence>(LANYARD_URL, 'lanyard', TIMEOUT_MS);
  const spotify = presence.data?.listening_to_spotify ? presence.data.spotify : null;
  return spotify ? { status: 'playing', track: fromLanyard(spotify), source: 'lanyard' } : null;
}

async function lookup(): Promise<NowPlaying> {
  // 1. what's playing right now
  try {
    const { item } = await statsfm<StatsfmCurrent>('/streams/current', TIMEOUT_MS);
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
    const { items } = await statsfm<StatsfmRecent>('/streams/recent', TIMEOUT_MS);
    const last = items[0];
    const pool = items.slice(0, RECENT_POOL).map((i) => ({ track: fromStatsfm(i.track), endedAt: i.endTime }));
    if (last) return { status: 'recent', track: fromStatsfm(last.track), endedAt: last.endTime, source: 'statsfm', pool };
  } catch {
    // nothing left to try
  }

  return { status: 'unavailable' };
}

// the cached answer, or a fresh one (failures aren't cached, so the next ask retries)
export async function currentlyPlaying(): Promise<NowPlaying> {
  const cache = await caches.open('now-playing');
  const key = new Request('https://cache.local/now-playing');
  const cached = await cache.match(key);
  if (cached) return (await cached.json()) as NowPlaying;

  const body = await lookup();
  if (body.status !== 'unavailable') {
    await cache.put(key, Response.json(body, { headers: { 'cache-control': `max-age=${TTL_SECONDS}` } }));
  }
  return body;
}
