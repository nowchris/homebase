-- how i'd build this: three tables to start, the rest arrive with their
-- collectors. sync_runs is the logbook (did each collector run, did it work),
-- music_months holds what stats.fm said about each month, and
-- monthly_summaries is the only table the public site ever reads.
-- wrangler applies these files in order and remembers which ones ran.

CREATE TABLE sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collector TEXT NOT NULL,
  started_at TEXT NOT NULL,   -- ISO 8601, UTC
  finished_at TEXT,
  ok INTEGER NOT NULL DEFAULT 0,
  items INTEGER NOT NULL DEFAULT 0,
  error TEXT
);
CREATE INDEX sync_runs_by_collector ON sync_runs (collector, started_at);

-- one row per month: total streams and the most played song
CREATE TABLE music_months (
  month TEXT PRIMARY KEY,     -- 'YYYY-MM', Eastern time
  streams INTEGER NOT NULL,
  top_track TEXT,             -- JSON: { name, artists, plays, image, url }
  fetched_at TEXT NOT NULL
);

-- sanitized numbers for the snow report, one row per stat per month
CREATE TABLE monthly_summaries (
  month TEXT NOT NULL,
  stat TEXT NOT NULL,         -- listened, watched, played, solved, saved, wished
  value INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'ready',  -- ready or approx
  note TEXT,
  highlight TEXT,             -- JSON for the flyover card
  updated_at TEXT NOT NULL,
  PRIMARY KEY (month, stat)
);
