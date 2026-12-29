-- Outpace accounts. Apply with:
--   wrangler d1 execute outpace --local --file=schema.sql
--   wrangler d1 execute outpace --remote --file=schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  handle      TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  callsign    TEXT NOT NULL DEFAULT '',
  bio         TEXT NOT NULL DEFAULT '',
  accent      INTEGER NOT NULL DEFAULT 158,
  public      INTEGER NOT NULL DEFAULT 1,
  pw_salt     TEXT NOT NULL,
  pw_hash     TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS devices (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL DEFAULT 'this PC',
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pairs (
  code       TEXT PRIMARY KEY,
  device     TEXT NOT NULL DEFAULT '',
  poll_hash  TEXT NOT NULL,
  user_id    TEXT REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  claimed_at INTEGER
);

CREATE TABLE IF NOT EXISTS runs (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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
  UNIQUE (user_id, ts, peak)
);

CREATE TABLE IF NOT EXISTS limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS runs_user_ts ON runs(user_id, ts DESC);
CREATE INDEX IF NOT EXISTS runs_ts ON runs(ts DESC);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
