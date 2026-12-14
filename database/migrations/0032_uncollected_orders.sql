-- Up Migration

-- Paid orders not yet collected, not collected or forfeited, one row per order: the end's sweep
-- reads the days holding them. day is text, as in order_list_views.
CREATE TABLE uncollected_orders (
  order_id  text NOT NULL PRIMARY KEY,
  vendor_id text NOT NULL,
  market_id text NOT NULL,
  day       text NOT NULL
);

-- Down Migration

DROP TABLE uncollected_orders;
