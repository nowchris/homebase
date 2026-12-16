-- one row per file per day i committed to it, filled by scripts/code-daily.ts
-- from my laptop. `file` is a hash, so no repo or path names leave the machine.
CREATE TABLE code_changes (
  day TEXT NOT NULL,           -- 'YYYY-MM-DD', eastern
  file TEXT NOT NULL,          -- hash of repo + path
  lines INTEGER NOT NULL,      -- added plus removed
  saved_at TEXT NOT NULL,
  PRIMARY KEY (day, file)
);
