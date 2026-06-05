# Phase 23 — Data Migration from Legacy System

> Token cost: **medium-large** (~50–80k).

## Prerequisites
- Phases completed: 0–22.

## Context for fresh session

Legacy Postgres schema (from old `backend/`) has ~35 SQLAlchemy tables with snake_case columns. New Prisma schema (Phase 1) has structurally similar models with camelCase, encrypted OAuth tokens, polymorphic `LibraryItem` split into proper tables, and several new tables (`Notification`, `RefreshToken`, `Session`, `UserIntegration`, `AiUsageEvent`). Analysis reference: [`plan/00-analysis.md`](./00-analysis.md) §2 (data model inventory) and §10 (hidden complexity #8 — `LibraryItem.content` polymorphism).

## Goal
- A one-shot migration script reads the legacy Postgres database, transforms each table into new-schema rows, writes to the new Postgres. Idempotent, resumable, observable.
- Bcrypt password hashes survive: each user's `passwordHash` carries forward; first login re-hashes to Argon2id transparently.
- OAuth tokens from `UserProfile.google_calendar_config` JSON get extracted into `UserIntegration` rows with AES-GCM encryption.
- `LibraryItem.content` JSON splits into `LessonPlan` / `Resource` / `Presentation` / `Quiz` rows based on `type`.
- Dry-run mode produces a report ("would migrate N users, M classrooms, K grades…") without writes.
- A reconciliation script post-migration compares row counts + spot-checks per table.

## Deliverables (checklist)

### Tooling
- [x] [`scripts/data-migration/`](../scripts/data-migration/) — TypeScript scripts; run via `tsx`.
  - `src/index.ts` — CLI entry: `migrate users`, `migrate classrooms`, `migrate all`, with `--dry-run`, `--resume`, `--batch-size`, `--from-id` flags.
  - `src/legacy-client.ts` — connection to the legacy DB (`pg` library).
  - `src/transforms/` — one file per table mapping legacy → new.
  - `src/checkpoint.ts` — checkpoints to `migration_state` table (in target DB) per source-table, last successful id.
- [x] Per-table transforms in dependency order:
  1. `User` + `UserProfile` → `User`, `Profile`, `UserPreferences`. `passwordHash` (legacy `hashed_password`) carried verbatim — flag bcrypt vs argon2 via prefix detection. `phone_number` → `phoneE164` (validate format; reject invalid).
  2. `UserProfile.google_calendar_config` + `emaktab_config` → `UserIntegration` rows. **Encrypt tokens on insert** using Phase 1's `encryptTokens()`. Legacy JSON with `accessToken` and `refreshToken` mandatory; rows missing either are skipped with a warning.
  3. `Community`, `CommunityMembership`, `CommunityPost`, `PostVote`, `CommunityComment`, `SavedPost`.
  4. `Classroom`, `SyllabusUnit`, `SyllabusTopic`, `Student`, `Enrollment`.
  5. `Assignment` (link to `SyllabusTopic` + `GradeCategory`).
  6. `GradeCategory`, `LearningStandard`, `assignment_standards`.
  7. `Grade`, `GradeChangeLog`.
  8. `AttendanceRecord`, `StudentNote`, `CommunicationLog`.
  9. `StandardMastery`.
  10. `RiskScore`, `Intervention`, `LearningGoal`, `InterventionNote`.
  11. `CalendarEvent`, `CalendarCategory`.
  12. `LibraryItem` → `LessonPlan` / `Resource` / `Presentation` / `Quiz`. Inspect `type`; map content fields per type. Anything with unknown type goes to a `_quarantine` table for manual review.
  13. `LibraryFavorite` (legacy didn't have an explicit table — derive from `is_favorite` on LibraryItem).
  14. `FeatureUsageLog` → `AiUsageEvent`. Map `feature` strings to the new code set; preserve `created_at`.
  15. `ActivityLog`, `SystemSetting`.
  16. `ContactMessage`.
  17. `PhoneVerification` — copy only unexpired rows.

### Order-of-operations
- [x] Transform order is dependency-driven. The script enforces it via a DAG; refusing to run a child before its parent.
- [x] Each table writes in batches (default 500 rows), with `prisma.$transaction` per batch for atomicity.
- [x] Foreign-key violations surface as quarantine rows, not aborts; an end-of-run report lists how many.

### Bcrypt → Argon2 re-hash on login
- [x] [`backend/src/modules/auth/utils/password.ts`](../backend/src/modules/auth/utils/password.ts) and [`backend/src/modules/auth/auth.service.ts`](../backend/src/modules/auth/auth.service.ts) — augment login:
  - If `passwordHash.startsWith('$2b$') || .startsWith('$2a$')`: verify with `bcrypt.compare`; on success, re-hash with Argon2id and `UPDATE user SET passwordHash = $1 WHERE id = $2`. The user never notices.
- [x] Add unit tests for both bcrypt and Argon2 paths.

### Quarantine table
- [x] [`backend/prisma/migrations/<n>_add_migration_quarantine/`](../backend/prisma/migrations/) — adds:
  ```prisma
  model MigrationQuarantine {
    id           String   @id @default(cuid())
    sourceTable  String
    sourceId     String
    reason       String
    payload      Json
    createdAt    DateTime @default(now())
  }
  ```
- [x] Migration runs that hit FK violations or schema mismatches write to quarantine. The team reviews after cutover.

### Reconciliation
- [x] [`scripts/data-migration/reconcile.ts`](../scripts/data-migration/reconcile.ts) — compares per-table row counts between source and target; spot-checks (random 100 rows per table) by primary key; emits a JSON report.
- [ ] Run reconcile in `--dry-run` mode against staging before cutover.

### Cutover script
- [x] [`scripts/data-migration/cutover.ts`](../scripts/data-migration/cutover.ts) — orchestrates:
  1. Enable read-only mode on legacy (no new writes).
  2. Run final delta migration (only new rows since last full run).
  3. Run reconcile; fail-loud on mismatches.
  4. Flip DNS for `api.ustoz-yordamchisi.uz` to the new backend.
  5. Smoke test the new system end-to-end with a smoke-account.
  6. Re-enable writes on the new system; legacy stays read-only as a safety net for 7 days.

### Dual-write fallback (optional)
- [x] [`scripts/data-migration/dual-write.md`](../scripts/data-migration/dual-write.md) — design doc; if cutover is too risky, we instead run dual-write for a week before flipping reads. Requires implementing a write-side proxy in the legacy backend that forwards mutations to the new API. Acceptable only if we have time; otherwise stick with the read-only cutover.

### Testing
- [x] [`scripts/data-migration/test/transforms.spec.ts`](../scripts/data-migration/test/transforms.spec.ts) — unit tests per transform, with fixture inputs.
- [ ] Stage rehearsal: 24h before production cutover, run the full migration against staging using a recent prod DB snapshot. Time it. Fix any issues.

## Implementation guidance

- **Idempotency**: every transform uses `upsert` keyed by `legacyId` or a stable composite. Re-running the migration is safe.
- **Resumability**: the `migration_state` table records the last-processed primary key per source-table. `--resume` reads it and continues.
- **Time zones**: legacy timestamps are stored without TZ. Treat as UTC unless evidence says otherwise.
- **Encryption key**: Phase 1's `TOKEN_ENCRYPTION_KEY` MUST be the production value when running this in production. Triple-check before launch.
- **Email collisions**: if a legacy user has a Google-OAuth login but also an unrelated password account on the new system (unlikely for v1 since the new system has no users yet), the migration wins.
- **Performance**: ~100k users + grades is fast. Watch out for `Grade` and `FeatureUsageLog` — millions of rows possible. Stream via cursor pagination on source.

## Success criteria (verification commands)

```bash
# Dry run against staging snapshot
LEGACY_DATABASE_URL=postgres://… \
DATABASE_URL=postgres://staging-new… \
pnpm tsx scripts/data-migration/src/index.ts migrate all --dry-run
# Report shows expected row counts, zero errors.

# Real run on staging
pnpm tsx scripts/data-migration/src/index.ts migrate all
# Then reconcile
pnpm tsx scripts/data-migration/reconcile.ts
# 0 quarantine, all counts match within tolerance.

# Login test for a migrated user
curl -s -X POST https://staging.ustoz-yordamchisi.uz/api/v1/auth/login -d '{"email":"migrated-user@example.com","password":"<known>"}' -H 'content-type: application/json'
# Returns 200 + JWT. Backend logs show "bcrypt -> argon2 re-hash for userId=…".

# Backfill OAuth integrations
psql $DATABASE_URL -c 'SELECT count(*) FROM "UserIntegration";'
# Matches legacy count of non-null google_calendar_config rows.
```

## Anti-goals
- Do not migrate audit logs older than 1 year. Filter at source.
- Do not migrate `PhoneVerification` rows older than 1 hour (they're short-lived TOTPs).
- Do not migrate active ClassScribe sessions. They die at cutover; teachers re-start.

## Handoff to next phase
Data migration validated against staging. Phase 24 is the production cutover plus the post-launch checklist.
