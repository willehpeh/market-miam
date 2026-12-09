-- Up Migration

ALTER TABLE catalogue_view_items ADD COLUMN vat_basis_points integer;

CREATE TABLE catalogue_view_vat_rates (
  vendor_id              text    PRIMARY KEY,
  usual_vat_basis_points integer NOT NULL
);

-- Down Migration

DROP TABLE catalogue_view_vat_rates;
ALTER TABLE catalogue_view_items DROP COLUMN vat_basis_points;
