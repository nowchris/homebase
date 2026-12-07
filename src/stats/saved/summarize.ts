/*
  how i'd build this: the number is how many videos i saved to "Up Next"
  that month, by the date each went on the playlist. the flyover card
  shows the newest one.
*/
import type { Summary } from '../../collectors/summary';
import { shortDate } from '../../lib/format';
import { PLAYLIST_ID } from './knobs';

export interface SavedVideo {
  video_id: string;
  title: string;
  channel: string | null;
  thumbnail: string | null;
  added_at: string;
}

export function summarizeSaved(videos: SavedVideo[]): Summary {
  const newest = [...videos].sort((a, b) => b.added_at.localeCompare(a.added_at))[0];
  return {
    value: videos.length,
    status: 'ready',
    note: null,
    highlight: newest
      ? {
          kicker: 'Latest saved video',
          title: newest.title,
          sub: `Saved ${shortDate(newest.added_at)}`,
          meta: newest.channel ?? 'Up Next on YouTube',
          image: newest.thumbnail,
          url: `https://www.youtube.com/playlist?list=${PLAYLIST_ID}`,
        }
      : null,
  };
}
