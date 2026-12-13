-- Up Migration

CREATE TABLE business_identity_views (
  vendor_id            text PRIMARY KEY,
  identity_fingerprint text,
  name_fingerprint     text,
  changed_at           text
);

-- Down Migration

DROP TABLE business_identity_views;
