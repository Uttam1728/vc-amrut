-- Once, on the existing database, before deploying the Swamini Vato reminder:
--   npx wrangler d1 execute vachanamrut-feedback --remote --file migrate-sv-reminder.sql
-- Everyone already subscribed keeps the 9:00 Vachanamrut reminder (vach = 1) and gets no Swamini Vato one until they turn it on.
ALTER TABLE push_subs ADD COLUMN vach INTEGER NOT NULL DEFAULT 1;
ALTER TABLE push_subs ADD COLUMN sv INTEGER NOT NULL DEFAULT 0;
ALTER TABLE push_subs ADD COLUMN last_sent_sv TEXT;
