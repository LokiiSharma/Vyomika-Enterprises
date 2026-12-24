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

CREATE TABLE IF NOT EXISTS trip_owner_approvals (trip_id TEXT PRIMARY KEY, amount_paise INTEGER NOT NULL CHECK(amount_paise>0), approved_by TEXT NOT NULL, approved_at INTEGER NOT NULL, notification_claim INTEGER, notified_at INTEGER);
