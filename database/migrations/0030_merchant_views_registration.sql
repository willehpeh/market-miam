-- Up Migration

ALTER TABLE merchant_views ADD COLUMN registration text;

-- Down Migration

ALTER TABLE merchant_views DROP COLUMN registration;
