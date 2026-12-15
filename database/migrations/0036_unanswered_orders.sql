-- Up Migration

-- Orders awaiting the vendor's answer, one row per order: the expiry sweep reads those past
-- answer_by, a disabled account's withdrawal a vendor's. day and answer_by are text, as in
-- order_list_views; answer_by is always an ISO instant in UTC, so it orders as text.
CREATE TABLE unanswered_orders (
  order_id  text NOT NULL PRIMARY KEY,
  vendor_id text NOT NULL,
  market_id text NOT NULL,
  day       text NOT NULL,
  answer_by text NOT NULL
);

CREATE INDEX unanswered_orders_answer_by ON unanswered_orders (answer_by);
CREATE INDEX unanswered_orders_vendor_id ON unanswered_orders (vendor_id);

-- Down Migration

DROP TABLE unanswered_orders;
