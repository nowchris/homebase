/*
  how i'd build this: the two facts the intro sentence needs that live in
  D1: one of the last five films i rated (from letterboxd) and a random
  video from my "Up Next" playlist. both are one-row queries the page runs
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

// one of my last five rated films, picked at random on each visit, so the
// sentence changes a little every time someone comes back
const RECENT_FILMS = 5;

export async function latestRated(db: D1Database): Promise<RatedFilm | null> {
  try {
    const { results } = await db
      .prepare('SELECT title, rating, link FROM film_watches WHERE rating IS NOT NULL ORDER BY watched_date DESC, rowid DESC LIMIT ?')
      .bind(RECENT_FILMS)
      .all<RatedFilm>();
    return results.length ? results[Math.floor(Math.random() * results.length)] : null;
  } catch {
    return null;
  }
}

// any video still on the "Up Next" playlist, picked at random on each visit
export async function nextVideo(db: D1Database): Promise<NextVideo | null> {
  try {
    const row = await db
      .prepare('SELECT video_id, title, channel FROM saved_videos WHERE removed_at IS NULL AND channel IS NOT NULL ORDER BY RANDOM() LIMIT 1')
      .first<{ video_id: string; title: string; channel: string }>();
    return row ? { channel: row.channel, title: row.title, link: `https://www.youtube.com/watch?v=${row.video_id}` } : null;
  } catch {
    return null;
  }
}
