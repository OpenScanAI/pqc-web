-- Scan history table for Cloudflare D1.
CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY,
  target TEXT NOT NULL,
  scanned_at TEXT NOT NULL,
  grade TEXT NOT NULL,
  score INTEGER NOT NULL,
  label TEXT NOT NULL,
  grp TEXT,
  cert_sig TEXT,
  edge TEXT,
  data TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scans_target_scanned_at ON scans (target, scanned_at DESC);
