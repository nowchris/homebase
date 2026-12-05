-- one row per game session, from discord (via lanyard), checked every
-- other minute. an open session has no ended_at; last_seen_at is the
-- newest check that still saw the game, so a session the watcher lost
-- track of (an outage) can be closed where it was last seen.
CREATE TABLE play_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game TEXT NOT NULL,
  details TEXT,
  image TEXT,
  started_at TEXT NOT NULL,   -- ISO, from discord's own start time when it has one
  last_seen_at TEXT NOT NULL, -- ISO
  ended_at TEXT               -- ISO, null while still playing
);

CREATE INDEX play_sessions_started ON play_sessions (started_at);
