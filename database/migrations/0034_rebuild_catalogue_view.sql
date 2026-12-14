-- Up Migration

-- A variant now has an ID, its name for one recorded before IDs. Rows already in the view
-- hold variants without one and will not self-heal on the next event, so clear the read
-- model and rewind its checkpoint; the boot poll replays the log, naming each variant.
-- Equivalent to Subscriptions.rebuild('catalogue-view').
DELETE FROM catalogue_view_items;
DELETE FROM catalogue_view_vat_rates;
UPDATE checkpoints SET position = 0 WHERE subscription_name = 'catalogue-view';

-- Down Migration

-- Identical by design: the older code replays into variants without IDs.
DELETE FROM catalogue_view_items;
DELETE FROM catalogue_view_vat_rates;
UPDATE checkpoints SET position = 0 WHERE subscription_name = 'catalogue-view';
