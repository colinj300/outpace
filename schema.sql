-- Outpace, keyed on the No Hesi name. No passwords: the overlay claims a name
-- with a per-install secret and everything else is read from the public
-- leaderboard.
--
--   wrangler d1 execute outpace --local --file=schema.sql
--   wrangler d1 execute outpace --remote --file=schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS profiles (
  name       TEXT PRIMARY KEY,              -- the No Hesi name, lowercase
  display    TEXT NOT NULL DEFAULT '',      -- as the leaderboard spells it
  pfp        TEXT NOT NULL DEFAULT '',
  steamid    TEXT NOT NULL DEFAULT '',
  accent     INTEGER NOT NULL DEFAULT 158,
  listed     INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  synced_at  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS installs (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL REFERENCES profiles(name) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS runs (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL REFERENCES profiles(name) ON DELETE CASCADE,
  ts         INTEGER NOT NULL,
  car        TEXT NOT NULL,
  track      TEXT NOT NULL,
  peak       REAL NOT NULL,
  dist       REAL NOT NULL,
  time       REAL NOT NULL,
  session    TEXT NOT NULL DEFAULT 'clean',
  curve      TEXT NOT NULL DEFAULT '[]',
  tags       TEXT NOT NULL DEFAULT '[]',
  note       TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  UNIQUE (name, ts, peak)
);

CREATE TABLE IF NOT EXISTS paces (
  code       TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  map        TEXT NOT NULL,
  car        TEXT NOT NULL DEFAULT '',
  best       REAL NOT NULL,
  time       REAL NOT NULL,
  curve      TEXT NOT NULL,
  uses       INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS lb_cache (
  key        TEXT PRIMARY KEY,
  body       TEXT NOT NULL,
  status     INTEGER NOT NULL DEFAULT 200,
  fetched_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS runs_name_ts ON runs(name, ts DESC);
CREATE INDEX IF NOT EXISTS runs_ts ON runs(ts DESC);
CREATE INDEX IF NOT EXISTS installs_name ON installs(name);
