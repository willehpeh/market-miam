-- Up Migration

CREATE TABLE merchant_views (
  vendor_id         text    PRIMARY KEY,
  can_take_payments boolean NOT NULL
);

-- Down Migration

DROP TABLE merchant_views;
