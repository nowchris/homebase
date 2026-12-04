-- videos saved to the youtube "Up Next" playlist. like the wishlist, a
-- video i take off the playlist after watching keeps its row (removed_at)
-- so it still counts for the month i saved it.
CREATE TABLE saved_videos (
  video_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  channel TEXT,
  thumbnail TEXT,
  added_at TEXT NOT NULL,     -- when it went on the playlist, ISO 8601 UTC
  removed_at TEXT
);
