-- Up Migration

DELETE FROM order_list_views;
UPDATE checkpoints SET position = 0 WHERE subscription_name = 'order-list';
ALTER TABLE order_list_views ADD COLUMN answer_by text NOT NULL;
ALTER TABLE order_list_views ADD COLUMN accepted_at text;
ALTER TABLE order_list_views ADD COLUMN cancelled_at text;
ALTER TABLE order_list_views ADD COLUMN collected_at text;

-- Down Migration

ALTER TABLE order_list_views DROP COLUMN collected_at;
ALTER TABLE order_list_views DROP COLUMN cancelled_at;
ALTER TABLE order_list_views DROP COLUMN accepted_at;
ALTER TABLE order_list_views DROP COLUMN answer_by;
