-- every bag of coffee i open, from the #brewing channel. the newest row
-- is what's "currently brewing" on the site.
CREATE TABLE brews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT NOT NULL UNIQUE, -- the discord message it came from
  bean TEXT NOT NULL,
  roaster TEXT,
  origin TEXT,
  started_at TEXT NOT NULL         -- when i posted it
);
