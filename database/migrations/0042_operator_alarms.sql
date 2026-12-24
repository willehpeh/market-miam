-- Up Migration

-- What the operator is alarmed of, one row per alarm: a vendor's market day whose wrong codes
-- tripped the alarm, or a payment captured by hand. day is text, as in order_list_views.
CREATE TABLE operator_alarms (
  kind       text NOT NULL,
  vendor_id  text NOT NULL,
  market_id  text NOT NULL,
  day        text NOT NULL,
  raised_at  timestamptz NOT NULL,
  payment_id text
);

-- Down Migration

DROP TABLE operator_alarms;
