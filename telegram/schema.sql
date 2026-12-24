CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,
  details TEXT NOT NULL,
  pickup INTEGER NOT NULL,
  created INTEGER NOT NULL,
  customer TEXT,
  owner_notified INTEGER DEFAULT 0,
  decision TEXT CHECK(decision IN ('confirmed','declined')),
  delivered INTEGER DEFAULT 0
);
