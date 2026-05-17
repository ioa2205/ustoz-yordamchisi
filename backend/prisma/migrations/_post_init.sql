-- ────────────────────────────────────────────────────────────────────────────
-- _post_init.sql
--
-- Append the contents of this file VERBATIM to the bottom of the generated
-- `migrations/<timestamp>_init/migration.sql` BEFORE committing.
--
-- Why this isn't in `schema.prisma`:
--   - Partial indexes are not yet expressible in Prisma model syntax.
--   - The append-only trigger on AdminAuditLog is a Postgres-specific guard
--     that Prisma can't model.
-- Prisma re-runs the migration file as-is on `migrate deploy`, so SQL added
-- here ships with the same migration.
-- ────────────────────────────────────────────────────────────────────────────

-- Partial indexes on soft-deleted models — make "WHERE deletedAt IS NULL"
-- queries scan only the live subset. Saves a sequential scan on heavy tables.
CREATE INDEX "User_active_idx"
  ON "User" ("createdAt") WHERE "deletedAt" IS NULL;

CREATE INDEX "Classroom_active_idx"
  ON "Classroom" ("teacherId", "isActive") WHERE "deletedAt" IS NULL;

CREATE INDEX "Student_active_idx"
  ON "Student" ("createdById", "isActive") WHERE "deletedAt" IS NULL;

CREATE INDEX "LessonPlan_active_idx"
  ON "LessonPlan" ("ownerId", "createdAt") WHERE "deletedAt" IS NULL;

CREATE INDEX "Resource_active_idx"
  ON "Resource" ("ownerId", "createdAt") WHERE "deletedAt" IS NULL;

CREATE INDEX "Presentation_active_idx"
  ON "Presentation" ("ownerId", "createdAt") WHERE "deletedAt" IS NULL;

CREATE INDEX "Quiz_active_idx"
  ON "Quiz" ("ownerId", "createdAt") WHERE "deletedAt" IS NULL;

-- AdminAuditLog append-only enforcement.
-- The Phase 11b archive job temporarily drops and recreates these triggers to
-- move rows older than 2 years to R2; see prisma/README.md.
CREATE OR REPLACE FUNCTION admin_audit_log_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'AdminAuditLog is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER admin_audit_log_no_update
  BEFORE UPDATE ON "AdminAuditLog"
  FOR EACH ROW EXECUTE FUNCTION admin_audit_log_immutable();

CREATE TRIGGER admin_audit_log_no_delete
  BEFORE DELETE ON "AdminAuditLog"
  FOR EACH ROW EXECUTE FUNCTION admin_audit_log_immutable();
