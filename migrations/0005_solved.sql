-- one row per puzzle per day. krillion comes from its progress api
-- (imported monthly), wordle and the mini from the nyt once that's
-- connected. saved_at lets the solved collector find months that need
-- their summary redone after an import.
CREATE TABLE puzzles (
  day TEXT NOT NULL,           -- the puzzle's date, 'YYYY-MM-DD'
  game TEXT NOT NULL,          -- krillion, wordle, mini
  solved INTEGER NOT NULL,     -- 1 if finished
  score INTEGER,               -- krillion points, wordle guesses, mini seconds
  detail TEXT,                 -- JSON, anything else worth keeping
  source TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  PRIMARY KEY (day, game)
);
CREATE INDEX puzzles_by_saved ON puzzles (saved_at);
