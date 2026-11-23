-- B12 — accounts created after the Phase 1 backfill have no school.
--
-- Teachers, students and school admins are school-scoped, and every tenant
-- write is stamped with the caller's schoolId. An account with a NULL schoolId
-- can neither read nor create anything (TenantStampError on every create).
-- Phase 1 parked every pre-tenancy account in the Demo School; sign-up did not,
-- so every account registered since then is stuck. Registration now assigns the
-- Demo School (default-school.ts); this backfills the accounts already created.
--
-- Data only: no schema change. Ministry-, platform- and region-scoped roles keep
-- a NULL schoolId, exactly as Phase 1 left them.

-- The Demo School and its region pair normally exist from Phase 1; recreate them
-- if a database lost them. Ids match the Phase 1 migration and prisma/seed.ts.
INSERT INTO "Region" ("id", "name", "kind", "parentId", "createdAt", "updatedAt")
VALUES ('demo_region_province', 'Demo Province', 'PROVINCE', NULL, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Region" ("id", "name", "kind", "parentId", "createdAt", "updatedAt")
VALUES ('demo_region_district', 'Demo District', 'DISTRICT', 'demo_region_province', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "School" ("id", "name", "code", "regionId", "isActive", "createdAt", "updatedAt")
VALUES ('demo_school_default', 'Demo School', 'DEMO-SCHOOL', 'demo_region_district', true, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

UPDATE "User"
SET "schoolId" = 'demo_school_default'
WHERE "schoolId" IS NULL
  AND "role" IN ('TEACHER', 'STUDENT', 'SCHOOL_ADMIN');
