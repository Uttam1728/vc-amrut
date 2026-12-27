CREATE TABLE IF NOT EXISTS reading_transfers (
  id TEXT PRIMARY KEY, payload TEXT NOT NULL, expires INTEGER NOT NULL, bucket TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS transfer_expiry ON reading_transfers(expires);
CREATE INDEX IF NOT EXISTS transfer_bucket ON reading_transfers(bucket);
