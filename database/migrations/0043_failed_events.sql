-- Up Migration

-- The events a processor set aside after its tries, one row per processor and event. The
-- event stays in the log: position names it, and nothing of its payload is copied here.
CREATE TABLE failed_events (
  processor    text NOT NULL,
  position     bigint NOT NULL,
  tries        integer NOT NULL,
  set_aside_at timestamptz NOT NULL,
  error_type   text NOT NULL,
  error_code   text,
  PRIMARY KEY (processor, position)
);

-- Down Migration

DROP TABLE failed_events;
