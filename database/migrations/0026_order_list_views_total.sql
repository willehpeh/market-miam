-- Up Migration

-- Each order's total in cents, summed from its lines when it is listed. The table is empty
-- wherever this runs: Ordering is not in AppModule yet, so no order has been listed.
ALTER TABLE order_list_views ADD COLUMN total integer NOT NULL;

-- Down Migration

ALTER TABLE order_list_views DROP COLUMN total;
