-- Once, on the existing database, BEFORE deploying the Satsang Diksha reminder (without these columns every subscribe fails):
--   npx wrangler d1 execute vachanamrut-feedback --remote --file migrate-sd-reminder.sql
ALTER TABLE push_subs ADD COLUMN sd INTEGER NOT NULL DEFAULT 0;
ALTER TABLE push_subs ADD COLUMN last_sent_sd TEXT;
