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
  user_agent  TEXT,
  resolved    INTEGER NOT NULL DEFAULT 0     -- 1 = done; until then the owner is reminded every morning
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
  ip_hash     TEXT,                          -- salted hash only (for rate limiting), never the raw IP
  vach        INTEGER NOT NULL DEFAULT 1,    -- wants the 9:00 Vachanamrut reminder
  sv          INTEGER NOT NULL DEFAULT 0,    -- wants the 9:05 Swamini Vato reminder
  yg          INTEGER NOT NULL DEFAULT 0,
  sd          INTEGER NOT NULL DEFAULT 0,    -- wants the 9:05 Satsang Diksha reminder
  last_sent_sd TEXT,
  last_sent_yg TEXT,
  last_sent_sv TEXT,                         -- last day the Swamini Vato reminder went out
  owner       INTEGER NOT NULL DEFAULT 0     -- 1 = the owner's phone: gets the open-feedback reminder
);
-- A database made before the feedback reminder:
--   ALTER TABLE feedback ADD COLUMN resolved INTEGER NOT NULL DEFAULT 0;
--   ALTER TABLE push_subs ADD COLUMN owner INTEGER NOT NULL DEFAULT 0;
-- A database made before the Swamini Vato reminder: run migrate-sv-reminder.sql once instead (adds the last three columns).
-- A database made before the Satsang Diksha reminder: run migrate-sd-reminder.sql once.
CREATE INDEX IF NOT EXISTS push_subs_ip_time ON push_subs (ip_hash, created_at);

-- /api/admin sign-ins (functions/api/admin.ts). Only a hash of the cookie is stored.
CREATE TABLE IF NOT EXISTS admin_sessions (
  hash        TEXT    PRIMARY KEY,
  email       TEXT    NOT NULL,
  expires     TEXT    NOT NULL
);
CREATE TABLE IF NOT EXISTS reading_transfers (
  id TEXT PRIMARY KEY, payload TEXT NOT NULL, expires INTEGER NOT NULL, bucket TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS transfer_expiry ON reading_transfers(expires);
CREATE INDEX IF NOT EXISTS transfer_bucket ON reading_transfers(bucket);
