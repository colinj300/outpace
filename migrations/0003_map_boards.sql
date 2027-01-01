-- True per-map boards. No Hesi's list for a map leaves out every driver whose
-- overall best is on another map, so those drivers are looked up one by one and
-- this remembers who has been asked about. Additive only.

CREATE TABLE IF NOT EXISTS probes (
  map        TEXT NOT NULL,
  name       TEXT NOT NULL,                 -- lowercase
  checked_at INTEGER NOT NULL,
  PRIMARY KEY (map, name)
) WITHOUT ROWID;

CREATE INDEX IF NOT EXISTS scores_map ON scores(map, name, score);
