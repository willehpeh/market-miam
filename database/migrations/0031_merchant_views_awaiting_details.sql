-- Up Migration

ALTER TABLE merchant_views ADD COLUMN awaiting_details boolean NOT NULL DEFAULT false;

-- Down Migration

ALTER TABLE merchant_views DROP COLUMN awaiting_details;
