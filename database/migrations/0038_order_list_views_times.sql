-- Up Migration

DELETE FROM order_list_views;
UPDATE checkpoints SET position = 0 WHERE subscription_name = 'order-list';
ALTER TABLE order_list_views ADD COLUMN answer_by text NOT NULL;

-- Down Migration

ALTER TABLE order_list_views DROP COLUMN answer_by;
