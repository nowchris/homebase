-- the weekly wrap: one intro sentence per week (keyed by its monday),
-- written by haiku from the facts saved beside it. a draft until i press
-- publish in discord; the newest published one is the site's intro.
CREATE TABLE weekly_wraps (
  week TEXT PRIMARY KEY,      -- the monday, 'YYYY-MM-DD' eastern
  sentence TEXT NOT NULL,     -- with [[kind|name]] marks (src/wrap/check.ts)
  facts TEXT NOT NULL,        -- JSON: what it was written from
  status TEXT NOT NULL,       -- draft or published
  created_at TEXT NOT NULL,
  published_at TEXT
);
