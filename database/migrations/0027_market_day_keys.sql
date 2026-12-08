-- Up Migration

CREATE TABLE market_day_keys (
  market_day_id text    PRIMARY KEY,
  day           text    NOT NULL,
  wrapped_key   bytea   NOT NULL,
  key_version   integer NOT NULL
);

-- Down Migration

DROP TABLE market_day_keys;
