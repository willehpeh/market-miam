-- Up Migration

ALTER TABLE market_day_views ADD COLUMN left_off_variants jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Down Migration

ALTER TABLE market_day_views DROP COLUMN left_off_variants;
