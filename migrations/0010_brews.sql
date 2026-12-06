-- every bag of coffee i open, from /brew in discord. the newest row is
-- what's "currently brewing" on the site.
CREATE TABLE brews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bean TEXT NOT NULL,
  roaster TEXT,
  origin TEXT,
  notes TEXT,               -- tasting notes, e.g. blueberry, jasmine
  started_at TEXT NOT NULL
);
