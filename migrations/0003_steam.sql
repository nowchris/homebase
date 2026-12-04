-- steam only reports lifetime playtime per game, so a daily snapshot of
-- every game's total is the only way to know how much i played in a month:
-- the month's hours are the difference between two snapshots.
CREATE TABLE steam_snapshots (
  day TEXT NOT NULL,          -- 'YYYY-MM-DD' eastern, taken just after midnight
  appid INTEGER NOT NULL,
  name TEXT NOT NULL,
  minutes INTEGER NOT NULL,   -- lifetime playtime at that moment
  PRIMARY KEY (day, appid)
);

-- the public steam wishlist. games keep the date i added them; when one
-- disappears from the wishlist it gets a removed_at instead of a delete,
-- so past months don't shrink.
CREATE TABLE steam_wishlist (
  appid INTEGER PRIMARY KEY,
  name TEXT,
  added_at TEXT NOT NULL,     -- ISO 8601, UTC
  removed_at TEXT
);
