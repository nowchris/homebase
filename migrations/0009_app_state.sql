-- small bits of state the worker has to remember between runs, by name.
-- first use: the id of the newest #solved message already read.
CREATE TABLE app_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
