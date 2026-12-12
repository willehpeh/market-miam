-- Up Migration

ALTER TABLE merchant_views ADD COLUMN registration text NOT NULL DEFAULT 'not-started';

-- Down Migration

ALTER TABLE merchant_views DROP COLUMN registration;
