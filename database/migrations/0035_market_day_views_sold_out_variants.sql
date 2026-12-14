-- Up Migration

ALTER TABLE market_day_views ADD COLUMN sold_out_variants jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Down Migration

ALTER TABLE market_day_views DROP COLUMN sold_out_variants;
