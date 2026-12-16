-- Up Migration

-- Each row names its order and the state it is in, the list following every order event. Rows
-- already in the view hold neither, so clear the read model and rewind its checkpoint; the boot
-- poll replays the log. Equivalent to Subscriptions.rebuild('order-list').
DELETE FROM order_list_views;
UPDATE checkpoints SET position = 0 WHERE subscription_name = 'order-list';
ALTER TABLE order_list_views ADD COLUMN order_id text NOT NULL;
ALTER TABLE order_list_views RENAME COLUMN status TO state;
CREATE UNIQUE INDEX order_list_views_order_id ON order_list_views (order_id);

-- Down Migration

DROP INDEX order_list_views_order_id;
DELETE FROM order_list_views;
UPDATE checkpoints SET position = 0 WHERE subscription_name = 'order-list';
ALTER TABLE order_list_views RENAME COLUMN state TO status;
ALTER TABLE order_list_views DROP COLUMN order_id;
