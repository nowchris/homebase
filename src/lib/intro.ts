/*
  how i'd build this: the two facts the intro sentence needs that live in
  D1: the newest film i gave a rating (from letterboxd) and the newest
  video on my "Up Next" playlist. both are one-row queries the page runs
  when it renders. a broken query leaves its part of the sentence out
  rather than breaking the page.
*/

export interface RatedFilm {
  title: string;
  rating: number; // 0.5 to 5
  link: string | null;
}

export interface NextVideo {
  channel: string;
  title: string;
  link: string;
}

export async function latestRated(db: D1Database): Promise<RatedFilm | null> {
  try {
    return await db
      .prepare('SELECT title, rating, link FROM film_watches WHERE rating IS NOT NULL ORDER BY watched_date DESC, rowid DESC LIMIT 1')
      .first<RatedFilm>();
  } catch {
    return null;
  }
}

export async function nextVideo(db: D1Database): Promise<NextVideo | null> {
  try {
    const row = await db
      .prepare('SELECT video_id, title, channel FROM saved_videos WHERE removed_at IS NULL AND channel IS NOT NULL ORDER BY added_at DESC LIMIT 1')
      .first<{ video_id: string; title: string; channel: string }>();
    return row ? { channel: row.channel, title: row.title, link: `https://www.youtube.com/watch?v=${row.video_id}` } : null;
  } catch {
    return null;
  }
}

// 4.5 → "★★★★½", the way letterboxd writes it
export const stars = (rating: number) => '★'.repeat(Math.floor(rating)) + (rating % 1 ? '½' : '');
