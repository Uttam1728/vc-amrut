-- Feedback from students. Apply with:
--   npx wrangler d1 execute vachanamrut-feedback --remote --file schema.sql
CREATE TABLE IF NOT EXISTS feedback (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  kind        TEXT    NOT NULL,          -- mistake | suggestion | other
  message     TEXT    NOT NULL,
  name        TEXT,
  quote       TEXT,                      -- e.g. "લો. ૬ · સંત સમાગમ › …" when sent from a card
  page        TEXT,                      -- the app link they were on
  ip_hash     TEXT,                      -- salted hash only (for rate limiting), never the raw IP
  user_agent  TEXT
);
CREATE INDEX IF NOT EXISTS feedback_ip_time ON feedback (ip_hash, created_at);

-- Daily 9 AM reminder: one row per browser that turned it on (functions/api/push.ts adds and removes,
-- push-worker/ sends). Only the browser's push address and keys — no name, no phone number.
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint    TEXT    PRIMARY KEY,           -- the push service address for that browser
  p256dh      TEXT    NOT NULL,              -- the browser's public key (encrypts the message)
  auth        TEXT    NOT NULL,              -- the browser's auth secret
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  last_sent   TEXT,                          -- last day a reminder went out (India date)
  fails       INTEGER NOT NULL DEFAULT 0,    -- failed sends in a row; removed after a few
  ip_hash     TEXT                           -- salted hash only (for rate limiting), never the raw IP
);
CREATE INDEX IF NOT EXISTS push_subs_ip_time ON push_subs (ip_hash, created_at);
