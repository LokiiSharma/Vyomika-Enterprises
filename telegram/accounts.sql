-- Apply once after schema.sql. Pre-existing requests are never assigned by matching phone.
ALTER TABLE trips ADD COLUMN verified_phone TEXT;
ALTER TABLE trips ADD COLUMN itinerary TEXT;
CREATE INDEX trips_verified ON trips(verified_phone,created DESC);
CREATE TABLE customers(phone TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL);
CREATE TABLE sessions(digest TEXT PRIMARY KEY, phone TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE sms_limits(bucket TEXT PRIMARY KEY, uses INTEGER NOT NULL, updated INTEGER NOT NULL);
