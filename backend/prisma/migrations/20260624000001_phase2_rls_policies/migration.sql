-- Phase 2 — Row-Level Security policies for tenant isolation.
--
-- Enforces data isolation at the database level. Every tenant table gets:
--   1. `ENABLE ROW LEVEL SECURITY`  — activates RLS
--   2. `FORCE ROW LEVEL SECURITY`   — applies even when the connecting user
--      owns the table (required because Prisma connects as `postgres`)
--   3. A single policy `tenant_isolation_policy` covering three scopes:
--      - 'school'   → rows where "schoolId" matches app.current_school_id
--      - 'region'   → rows whose school is in the admin's region (or child districts)
--      - 'ministry' → all rows (no filter)
--
-- The GUCs are set per-request via `SET LOCAL` inside a transaction, so they
-- never leak between requests. If no GUC is set, `current_setting(..., true)`
-- returns '' and the policy evaluates to FALSE → zero rows (safe default).
--
-- See project-documentation/multi-tenant-platform-plan.md §5.

-- ─────────────────────────────────────────────────────────────────────────────
-- Helper: a reusable policy expression. Postgres doesn't support parameterized
-- policies, so we repeat the expression per table via this migration. The
-- expression is identical for every table — the only varying part is the table
-- name in the ALTER/CREATE POLICY statements.
-- ─────────────────────────────────────────────────────────────────────────────

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Classroom
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Classroom" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Classroom" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Classroom"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. SyllabusUnit
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "SyllabusUnit" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyllabusUnit" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "SyllabusUnit"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. SyllabusTopic
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "SyllabusTopic" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyllabusTopic" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "SyllabusTopic"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. Student
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Student" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Student" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Student"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 5. Enrollment
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Enrollment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Enrollment" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Enrollment"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 6. GradeCategory
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "GradeCategory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GradeCategory" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "GradeCategory"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 7. Assignment
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Assignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Assignment" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Assignment"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 8. Grade
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Grade" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Grade" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Grade"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 9. GradeChangeLog
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "GradeChangeLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GradeChangeLog" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "GradeChangeLog"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 10. AttendanceRecord
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "AttendanceRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AttendanceRecord" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "AttendanceRecord"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 11. StudentNote
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "StudentNote" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentNote" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "StudentNote"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 12. CommunicationLog
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "CommunicationLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CommunicationLog" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "CommunicationLog"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 13. LearningStandard
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "LearningStandard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningStandard" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "LearningStandard"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 14. AssignmentStandard
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "AssignmentStandard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AssignmentStandard" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "AssignmentStandard"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 15. StandardMastery
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "StandardMastery" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StandardMastery" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "StandardMastery"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 16. RiskScore
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "RiskScore" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RiskScore" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "RiskScore"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 17. Intervention
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Intervention" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Intervention" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Intervention"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 18. InterventionNote
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "InterventionNote" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "InterventionNote" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "InterventionNote"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 19. LearningGoal
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "LearningGoal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LearningGoal" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "LearningGoal"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 20. LessonPlan
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "LessonPlan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LessonPlan" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "LessonPlan"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 21. Resource
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Resource" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Resource" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Resource"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 22. Presentation
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Presentation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Presentation" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Presentation"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 23. Quiz
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Quiz" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Quiz" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Quiz"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 24. LibraryFavorite
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "LibraryFavorite" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LibraryFavorite" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "LibraryFavorite"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 25. CalendarCategory
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "CalendarCategory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CalendarCategory" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "CalendarCategory"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 26. CalendarEvent
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "CalendarEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CalendarEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "CalendarEvent"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 27. ClassSession
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "ClassSession" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassSession" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "ClassSession"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 28. ClassSessionConsent
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "ClassSessionConsent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassSessionConsent" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "ClassSessionConsent"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 29. TranscriptChunk
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "TranscriptChunk" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TranscriptChunk" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "TranscriptChunk"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 30. SessionBookmark
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "SessionBookmark" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SessionBookmark" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "SessionBookmark"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 31. SessionSummary
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "SessionSummary" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SessionSummary" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "SessionSummary"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 32. AiUsageEvent
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "AiUsageEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AiUsageEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "AiUsageEvent"
  USING (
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
  );

-- ═══════════════════════════════════════════════════════════════════════════
-- 33. Invitation (has schoolId, is tenant-scoped)
-- ═══════════════════════════════════════════════════════════════════════════
ALTER TABLE "Invitation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invitation" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_policy ON "Invitation"
  USING (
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
  );
