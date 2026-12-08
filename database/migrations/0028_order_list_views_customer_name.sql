-- Up Migration

ALTER TABLE order_list_views ADD COLUMN customer_name text;

-- Down Migration

ALTER TABLE order_list_views DROP COLUMN customer_name;
