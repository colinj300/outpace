-- Overlay 4.8: Steam verification, signed runs, sanity flags, score history.
-- Applied once by `wrangler d1 migrations apply`, which remembers it. Additive
-- only: 4.7-era code keeps working on the migrated database.

ALTER TABLE profiles ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE profiles ADD COLUMN verified_steamid TEXT NOT NULL DEFAULT '';
ALTER TABLE installs ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN signed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN flags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE runs ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN install TEXT NOT NULL DEFAULT '';
ALTER TABLE paces ADD COLUMN run_id TEXT NOT NULL DEFAULT '';
ALTER TABLE lb_cache ADD COLUMN refreshing INTEGER NOT NULL DEFAULT 0;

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

CREATE UNIQUE INDEX IF NOT EXISTS verifications_state ON verifications(state_hash) WHERE state_hash IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS verifications_nonce ON verifications(nonce) WHERE nonce IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS paces_run ON paces(run_id) WHERE run_id != '';
