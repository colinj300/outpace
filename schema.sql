-- Outpace, keyed on the No Hesi name. No passwords: the overlay claims a name
-- with a per-install secret, Steam can prove it, and everything else is read
-- from the public leaderboard.
--
-- For a NEW database only:
--   wrangler d1 execute outpace --local --file=schema.sql
-- An existing one is brought up to date with the files in migrations/:
--   wrangler d1 migrations apply outpace --remote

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
  synced_at  INTEGER NOT NULL DEFAULT 0,
  verified   INTEGER NOT NULL DEFAULT 0,    -- when Steam last proved it, 0 never
  verified_steamid TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS installs (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL REFERENCES profiles(name) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_seen  INTEGER NOT NULL DEFAULT 0,
  verified   INTEGER NOT NULL DEFAULT 0     -- when this PC was proved, 0 never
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
  signed     INTEGER NOT NULL DEFAULT 0,    -- carried a valid signature
  verified   INTEGER NOT NULL DEFAULT 0,    -- came from a Steam-proved PC
  flags      TEXT NOT NULL DEFAULT '[]',    -- sanity reasons, see _lib/sanity.js
  hidden     INTEGER NOT NULL DEFAULT 0,    -- by moderation
  install    TEXT NOT NULL DEFAULT '',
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
  created_at INTEGER NOT NULL,
  run_id     TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS lb_cache (
  key        TEXT PRIMARY KEY,
  body       TEXT NOT NULL,
  status     INTEGER NOT NULL DEFAULT 200,
  fetched_at INTEGER NOT NULL,
  refreshing INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

-- Bests seen on the No Hesi board, one row each. Their API has no history, so
-- this is the only record of how a driver got where they are.
CREATE TABLE IF NOT EXISTS scores (
  name      TEXT NOT NULL,                  -- lowercase
  map       TEXT NOT NULL,
  mode      TEXT NOT NULL DEFAULT 'solo',
  score     INTEGER NOT NULL,
  car       TEXT NOT NULL DEFAULT '',
  speed     REAL NOT NULL DEFAULT 0,        -- km/h average
  distance  REAL NOT NULL DEFAULT 0,        -- km
  time      REAL NOT NULL DEFAULT 0,        -- seconds
  passed    INTEGER NOT NULL DEFAULT 0,
  combo     REAL NOT NULL DEFAULT 0,
  position  INTEGER NOT NULL DEFAULT 0,     -- when we first saw it
  rank_name TEXT NOT NULL DEFAULT '',
  tier      INTEGER NOT NULL DEFAULT 0,
  created   TEXT NOT NULL DEFAULT '',
  extra     TEXT NOT NULL DEFAULT '{}',     -- tyre, camera, input, team
  seen_at   INTEGER NOT NULL,
  PRIMARY KEY (name, map, mode, score)
) WITHOUT ROWID;

-- One Steam sign-in link. Codes and states are stored hashed; the network is a
-- hash salted with the code, so the address itself is never kept.
CREATE TABLE IF NOT EXISTS verifications (
  code_hash  TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  install    TEXT NOT NULL,
  net        TEXT NOT NULL DEFAULT '',
  country    TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  state_hash TEXT,
  state_at   INTEGER NOT NULL DEFAULT 0,
  unlink     INTEGER NOT NULL DEFAULT 0,    -- also drop the name's other PCs
  nonce      TEXT,                          -- Steam's response nonce, once only
  used_at    INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS runs_name_ts ON runs(name, ts DESC);
CREATE INDEX IF NOT EXISTS runs_ts ON runs(ts DESC);
CREATE INDEX IF NOT EXISTS installs_name ON installs(name);
CREATE UNIQUE INDEX IF NOT EXISTS verifications_state ON verifications(state_hash) WHERE state_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS verifications_nonce ON verifications(nonce) WHERE nonce IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS paces_run ON paces(run_id) WHERE run_id != '';

-- Tell `wrangler d1 migrations apply` that a fresh database is already current.
-- On an old one the columns are missing and nothing is marked.
CREATE TABLE IF NOT EXISTS d1_migrations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT UNIQUE,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT OR IGNORE INTO d1_migrations (name) SELECT '0001_baseline.sql'
  WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE name = 'runs' AND sql LIKE '%signed%');
INSERT OR IGNORE INTO d1_migrations (name) SELECT '0002_verify_history.sql'
  WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE name = 'runs' AND sql LIKE '%signed%');
INSERT OR IGNORE INTO d1_migrations (name) SELECT '0003_map_boards.sql'
  WHERE EXISTS (SELECT 1 FROM sqlite_master WHERE name = 'runs' AND sql LIKE '%signed%');

CREATE TABLE IF NOT EXISTS probes (
  map        TEXT NOT NULL,
  name       TEXT NOT NULL,                 -- lowercase
  checked_at INTEGER NOT NULL,
  PRIMARY KEY (map, name)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS scores_map ON scores(map, name, score);
