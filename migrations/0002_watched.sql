-- every film logged on letterboxd, one row per viewing. the export fills
-- the history once; the rss feed keeps it current. a viewing is the same
-- one if the date, title and year match, so the two sources never double up.
CREATE TABLE film_watches (
  watched_date TEXT NOT NULL,   -- 'YYYY-MM-DD', the date i logged it for
  title TEXT NOT NULL,
  year INTEGER,
  rating REAL,                  -- 0.5 to 5, or null
  rewatch INTEGER NOT NULL DEFAULT 0,
  review TEXT,
  poster TEXT,
  link TEXT,
  tmdb_id TEXT,
  source TEXT NOT NULL,         -- export or rss
  PRIMARY KEY (watched_date, title, year)
);
