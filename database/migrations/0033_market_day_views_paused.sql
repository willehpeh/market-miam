-- Up Migration

ALTER TABLE market_day_views ADD COLUMN paused boolean NOT NULL DEFAULT false;
ALTER TABLE market_day_views ADD COLUMN paused_until text;

-- Down Migration

ALTER TABLE market_day_views DROP COLUMN paused_until;
ALTER TABLE market_day_views DROP COLUMN paused;
