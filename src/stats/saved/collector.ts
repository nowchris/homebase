/*
  how i'd build this: every couple of hours, page through the playlist
  with the youtube data api (50 videos a page, `nextPageToken` points at
  the next one), save anything new, mark anything gone as removed, and
  redo the months that changed.

  from scratch this is the same loop you'd write against any paged api:
  ask, keep the results, follow the token until there isn't one.
*/
import type { Collector } from '../../collectors';
import { upsertSummary } from '../../collectors/summary';
import { easternTime, monthKey, monthRange, previousMonth, type MonthKey } from '../../lib/months';
import { FIRST_MONTH, MAX_PAGES, PLAYLIST_ID, RUN_AT_MINUTE, RUN_EVERY_HOURS, TIMEOUT_MS } from './knobs';
import { summarizeSaved, type SavedVideo } from './summarize';

interface PlaylistPage {
  nextPageToken?: string;
  items: {
    snippet: {
      publishedAt: string; // when it was added to the playlist
      title: string;
      videoOwnerChannelTitle?: string;
      resourceId: { videoId: string };
      thumbnails?: { medium?: { url: string }; default?: { url: string } };
    };
  }[];
}

async function fetchPlaylist(key: string): Promise<SavedVideo[]> {
  const videos: SavedVideo[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
    url.search = new URLSearchParams({ part: 'snippet', playlistId: PLAYLIST_ID, maxResults: '50', key, ...(pageToken ? { pageToken } : {}) }).toString();
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`youtube answered ${res.status}`);
    const json = (await res.json()) as PlaylistPage;

    for (const { snippet } of json.items) {
      videos.push({
        video_id: snippet.resourceId.videoId,
        title: snippet.title,
        channel: snippet.videoOwnerChannelTitle ?? null,
        thumbnail: snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.default?.url ?? null,
        added_at: snippet.publishedAt,
      });
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }
  return videos;
}

export const saved: Collector = {
  name: 'saved',
  due: (now) => {
    const { hour, minute } = easternTime(now);
    return minute === RUN_AT_MINUTE && hour % RUN_EVERY_HOURS === 0;
  },
  async run(env, now) {
    const db = env.DB;
    const videos = await fetchPlaylist(await env.YOUTUBE_API_KEY.get());
    const known = new Map(
      (await db.prepare('SELECT video_id, removed_at FROM saved_videos').all<{ video_id: string; removed_at: string | null }>()).results.map(
        (r) => [r.video_id, r.removed_at]
      )
    );
    const onPlaylist = new Set(videos.map((v) => v.video_id));
    const touched = new Set<string>([monthKey(now), previousMonth(monthKey(now))]);
    const writes: D1PreparedStatement[] = [];

    for (const v of videos) {
      if (known.has(v.video_id) && known.get(v.video_id) === null) continue;
      touched.add(monthKey(new Date(v.added_at)));
      writes.push(
        db
          .prepare(
            `INSERT INTO saved_videos (video_id, title, channel, thumbnail, added_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (video_id) DO UPDATE SET title = excluded.title, channel = excluded.channel,
               thumbnail = excluded.thumbnail, added_at = excluded.added_at, removed_at = NULL`
          )
          .bind(v.video_id, v.title, v.channel, v.thumbnail, v.added_at)
      );
    }
    for (const [id, removedAt] of known) {
      if (!onPlaylist.has(id) && removedAt === null) {
        writes.push(db.prepare('UPDATE saved_videos SET removed_at = ? WHERE video_id = ?').bind(now.toISOString(), id));
      }
    }
    if (writes.length) await db.batch(writes);

    const summaries = await Promise.all(
      [...touched].filter((month) => month >= FIRST_MONTH).map(async (month) => {
        const { start, end } = monthRange(month as MonthKey);
        const { results } = await db
          .prepare('SELECT * FROM saved_videos WHERE added_at >= ? AND added_at < ?')
          .bind(start.toISOString(), end.toISOString())
          .all<SavedVideo>();
        return upsertSummary(db, month, 'saved', summarizeSaved(results));
      })
    );
    if (summaries.length) await db.batch(summaries);
    return videos.length;
  },
};
