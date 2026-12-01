-- Run after schema.sql, portal.sql, workspace.sql, catalog.sql, and login.sql.
-- Creates or resets the requested administrator login. Safe to rerun.
BEGIN;

DO $$
DECLARE
  admin_id bigint;
  account_role text;
BEGIN
  SELECT u.user_id, u.role INTO admin_id, account_role
  FROM login_credential c JOIN application_user u USING (user_id)
  WHERE c.email = 'admin@lac.com';

  IF admin_id IS NOT NULL THEN
    IF account_role <> 'admin' THEN
      RAISE EXCEPTION 'admin@lac.com is already assigned to a non-admin account';
    END IF;
    UPDATE application_user SET is_active = true WHERE user_id = admin_id;
  ELSE
    INSERT INTO application_user (auth_provider_user_id, role)
    VALUES ('school-admin', 'admin')
    ON CONFLICT (auth_provider_user_id) DO UPDATE SET is_active = true
      WHERE application_user.role = 'admin'
    RETURNING user_id INTO admin_id;

    IF admin_id IS NULL THEN
      RAISE EXCEPTION 'school-admin is already assigned to a non-admin account';
    END IF;
  END IF;

  INSERT INTO login_credential (user_id, email, password_hash)
  VALUES (admin_id, 'admin@lac.com', crypt('abcd1234', gen_salt('bf', 12)))
  ON CONFLICT (user_id) DO UPDATE
    SET email = excluded.email,
        password_hash = excluded.password_hash,
        updated_at = clock_timestamp();

  -- Resetting this login also revokes its existing sessions.
  DELETE FROM login_session WHERE user_id = admin_id;
END;
$$;

COMMIT;
