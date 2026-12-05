-- Up Migration

-- The vendor's list of a market day's orders, one row per placed order. day and received_at
-- are text, as in market_day_views: pg would hand back a JS Date for date or timestamptz.
CREATE TABLE order_list_views (
  vendor_id   text    NOT NULL,
  market_id   text    NOT NULL,
  day         text    NOT NULL,
  number      integer NOT NULL,
  lines       jsonb   NOT NULL,
  received_at text    NOT NULL,
  status      text    NOT NULL,
  PRIMARY KEY (vendor_id, market_id, day, number)
);

-- Down Migration

DROP TABLE order_list_views;
