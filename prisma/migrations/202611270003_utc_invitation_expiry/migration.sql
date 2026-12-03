-- Managed PostgreSQL does not allow non-superusers to attach custom GUCs
-- to functions. Set and restore the RLS context inside this narrow lookup.
CREATE OR REPLACE FUNCTION lookup_invitation(token text) RETURNS TABLE("tenantId" text,email text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE previous_platform text := current_setting('app.platform', true);
BEGIN
  PERFORM set_config('app.platform', 'true', true);
  RETURN QUERY SELECT i."tenantId", i.email FROM "Invitation" i
    WHERE i."tokenHash"=token AND i."acceptedAt" IS NULL AND i."expiresAt">(now() AT TIME ZONE 'UTC');
  PERFORM set_config('app.platform', coalesce(previous_platform, ''), true);
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.platform', coalesce(previous_platform, ''), true);
  RAISE;
END;
$$;
