-- Apply after portal.sql. Tracks anonymous homepage assistant usage by client key.
BEGIN;
CREATE TABLE IF NOT EXISTS public_chat_quota (
  client_key text NOT NULL CHECK (client_key ~ '^[0-9a-f]{64}$'),
  local_day date NOT NULL,
  requests integer NOT NULL CHECK (requests BETWEEN 1 AND 10),
  PRIMARY KEY (client_key, local_day)
);
COMMIT;
