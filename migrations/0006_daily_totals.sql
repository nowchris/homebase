-- the season's running total for each stat, written once a night after
-- the collectors finish. the page compares today's total with the
-- latest one from before today to show "+N since yesterday".
CREATE TABLE daily_totals (
  day TEXT NOT NULL,          -- 'YYYY-MM-DD' eastern
  stat TEXT NOT NULL,
  season TEXT NOT NULL,       -- e.g. 2026-winter
  value INTEGER NOT NULL,
  PRIMARY KEY (day, stat)
);
