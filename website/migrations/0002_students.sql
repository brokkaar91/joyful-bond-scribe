-- The student check (docs/DECISIONS.md, 2026-12-13): one school address unlocks the
-- student price once. Only a keyed hash of the address (HMAC with STUDENT_SECRET),
-- never the address. The Worker also creates this table itself on first use.

CREATE TABLE IF NOT EXISTS student_checks (
  who        TEXT PRIMARY KEY,   -- HMAC of the school address
  checked_at INTEGER NOT NULL    -- when the code was confirmed (ms)
);
