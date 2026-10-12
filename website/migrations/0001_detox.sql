-- Detox Together (docs/DECISIONS.md, 2026-10-12). Only dots, never minutes or apps.
-- Apply with: npx wrangler d1 migrations apply screenlimit-detox --remote

CREATE TABLE IF NOT EXISTS leagues (
  code        TEXT PRIMARY KEY,
  kind        TEXT NOT NULL DEFAULT 'detox',   -- room for 'pause-together' later
  name        TEXT NOT NULL,
  wager_place TEXT CHECK (wager_place IN ('first', 'last')),
  wager_does  TEXT,
  wager_week  TEXT,                            -- Monday of the week the wager is for
  created_day TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
  league        TEXT NOT NULL REFERENCES leagues(code),
  member        TEXT NOT NULL,                 -- HMAC of the anonymous id; never the id itself
  name          TEXT NOT NULL,
  why           TEXT,
  joined_day    TEXT NOT NULL,
  rounds        TEXT NOT NULL,                 -- JSON array of day-1 keys
  device_badges TEXT,                          -- JSON array, e.g. ["night-owl"]
  team          TEXT,                          -- room for team against team later
  last_seen_day TEXT NOT NULL,
  PRIMARY KEY (league, member)
);

CREATE TABLE IF NOT EXISTS days (
  league TEXT NOT NULL,
  member TEXT NOT NULL,
  day    TEXT NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('kept', 'bent')),
  PRIMARY KEY (league, member, day)
);

CREATE TABLE IF NOT EXISTS waves (
  league      TEXT NOT NULL,
  from_member TEXT NOT NULL,
  to_member   TEXT NOT NULL,
  day         TEXT NOT NULL,
  PRIMARY KEY (league, from_member, to_member, day)
);

CREATE INDEX IF NOT EXISTS members_last_seen ON members (last_seen_day);
