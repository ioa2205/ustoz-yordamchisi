-- Phase 3 — make the RLS policies actually binding, and close the write side.
--
-- Two gaps this closes:
--
-- 1. **The connecting role bypassed RLS.** Phase 2 enabled ENABLE + FORCE ROW
--    LEVEL SECURITY on 33 tables, but the application connects as `postgres`,
--    which is a superuser locally and carries `rolbypassrls` on Supabase.
--    Superusers and BYPASSRLS roles ignore row security entirely — FORCE does
--    not change that, it only removes the *table owner's* exemption. So the
--    isolation guarantee was inert against the role we actually connect with.
--    This creates a dedicated `app_user` role with NOBYPASSRLS for the
--    application to connect as.
--
-- 2. **Policies had no WITH CHECK.** A policy with only USING filters reads.
--    Postgres does fall back to USING for the write check when WITH CHECK is
--    omitted, but that fallback does NOT apply to plain INSERT — an INSERT
--    against a USING-only policy is rejected outright rather than validated,
--    and UPDATE could move a row out of the caller's scope. Stating WITH CHECK
--    explicitly makes the write rule the same as the read rule on every table.
--
-- See project-documentation/multi-tenant-platform-plan.md §5.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. The application role.
-- ─────────────────────────────────────────────────────────────────────────────
-- Created only if absent so the migration is safe to re-run and safe on
-- managed platforms where the role may be provisioned out of band.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    -- NOLOGIN by default: the deploy step sets a password out of band so no
    -- credential is ever committed to the repository.
    CREATE ROLE app_user NOLOGIN NOBYPASSRLS;
  ELSE
    ALTER ROLE app_user NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- New tables created by later migrations inherit the same grants.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_user;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Restate every tenant policy with an explicit WITH CHECK.
-- ─────────────────────────────────────────────────────────────────────────────
-- The expression is identical for USING and WITH CHECK: a row is readable and
-- writable only within the caller's scope. Applied by loop so the 33 tables
-- cannot drift apart, and so this file stays reviewable.
DO $$
DECLARE
  tbl text;
  policy_expr text := $expr$(
    current_setting('app.scope', true) = 'ministry'
    OR (
      current_setting('app.scope', true) = 'region'
      AND "schoolId" IN (
        SELECT s."id" FROM "School" s
        WHERE s."regionId" IN (
          SELECT r."id" FROM "Region" r
          WHERE r."id" = current_setting('app.current_region_id', true)
             OR r."parentId" = current_setting('app.current_region_id', true)
        )
      )
    )
    OR (
      current_setting('app.scope', true) = 'school'
      AND "schoolId" = current_setting('app.current_school_id', true)
    )
  )$expr$;
BEGIN
  FOR tbl IN
    SELECT c.relname
    FROM pg_policy p
    JOIN pg_class c ON c.oid = p.polrelid
    WHERE p.polname = 'tenant_isolation_policy'
  LOOP
    EXECUTE format('DROP POLICY tenant_isolation_policy ON %I', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING %s WITH CHECK %s',
      tbl, policy_expr, policy_expr
    );
  END LOOP;
END
$$;
