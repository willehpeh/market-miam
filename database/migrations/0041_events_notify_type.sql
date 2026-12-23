-- Up Migration

CREATE OR REPLACE FUNCTION events_notify_append() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('events', NEW.event_type);
  RETURN NULL;
END;
$$;

-- Down Migration

CREATE OR REPLACE FUNCTION events_notify_append() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('events', '');
  RETURN NULL;
END;
$$;
