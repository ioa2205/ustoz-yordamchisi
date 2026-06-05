# Prisma — backend database layer

Source of truth for the application database. See `plan/01-architecture.md §2`
for the full schema rationale.

## Layout

```
backend/prisma/
  schema.prisma          ← models, enums, indexes
  seed.ts                ← idempotent seed (permissions, settings, demo data)
  encryption.ts          ← AES-256-GCM helpers for UserIntegration.encryptedTokens
  extensions/
    soft-delete.ts       ← Prisma client extension that hides deletedAt != null rows
  migrations/
    <ts>_init/           ← single initial migration; run-once on a fresh DB
```

The generated client lives at `backend/node_modules/.prisma/client` after
`pnpm --filter backend run db:generate`.

## Commands

| Script | What it does |
|---|---|
| `db:generate` | Regenerate the typed Prisma client. Run after editing `schema.prisma`. |
| `db:migrate` | Create + apply a new migration in dev (`prisma migrate dev`). |
| `db:migrate:deploy` | Apply pending migrations without prompting; used in CI / Fly release_command. |
| `db:reset` | Drop and recreate the DB, then re-run all migrations and the seed. Destructive — local only. |
| `db:seed` | Run the seeder. Idempotent; safe to re-run. |
| `db:studio` | Open Prisma Studio. |

All scripts respect the `DATABASE_URL` / `DIRECT_URL` env vars. In production
`db:migrate:deploy` **must** point `DIRECT_URL` at the unpooled Supabase port
(5432) — Prisma's migration engine relies on prepared statements that the
Supavisor transaction-mode pooler at port 6543 breaks.

## First-time bootstrap (Phase 1 only)

The repo ships `schema.prisma` and `_post_init.sql` but **not** the generated
migration directory — Prisma must produce that against a real Postgres so the
fingerprint in `migration_lock.toml` matches the running version.

```bash
# 1. Start Postgres
docker compose -f infrastructure/docker-compose.yml up -d

# 2. Install deps (from repo root)
pnpm install

# 3. Generate the typed client + produce the init migration
pnpm --filter backend run db:generate
pnpm --filter backend run db:migrate -- --name init

# 4. Append the raw SQL block from prisma/migrations/_post_init.sql to the
#    BOTTOM of the freshly created prisma/migrations/<ts>_init/migration.sql,
#    then re-apply it (so the trigger + partial indexes exist locally):
cat prisma/migrations/_post_init.sql \
  >> prisma/migrations/$(ls -1 prisma/migrations | grep _init | tail -1)/migration.sql
pnpm --filter backend run db:reset            # rebuilds the DB from the full file
pnpm --filter backend run db:seed
```

After this, commit:
- `prisma/migrations/<ts>_init/migration.sql` (with the appended block)
- `prisma/migrations/migration_lock.toml`

Subsequent migrations follow the normal `migrate dev --name <change>` flow.

## Adding a model

1. Edit `schema.prisma`. Follow the conventions in the file header:
   - `camelCase` field names; let Prisma generate camelCase Postgres columns
     (do not `@map`).
   - Every relation declares `onDelete` explicitly.
   - Add a `deletedAt DateTime?` **only** if the model belongs in
     `SOFT_DELETED_MODELS` (see `extensions/soft-delete.ts`).
   - Add `createdAt` / `updatedAt` to mutable models.
2. Run `pnpm --filter backend run db:migrate --name <descriptive_change_name>`.
   Inspect the generated SQL in `prisma/migrations/<ts>_<name>/migration.sql`.
3. If your change needs raw SQL (partial indexes, triggers, materialized views),
   append it to the generated `migration.sql` **before** committing. Prisma
   tracks the whole file, so the next `migrate deploy` runs your SQL too.
4. Re-run `pnpm --filter backend run db:seed` to backfill any new reference
   data; update `seed.ts` first if needed.
5. Commit `schema.prisma`, the new migration directory, and `migration_lock.toml`.

## Migration model in production (expand → migrate → contract)

We never ship destructive migrations to a running production. The pattern is:

1. **Expand** — add the new column/table, nullable or with a default. Deploy.
2. **Migrate data** — backfill in a BullMQ job or a dedicated script that runs
   under a feature flag. Verify.
3. **Contract** — once the new shape is fully populated and old code paths are
   removed, drop the legacy column/table in a follow-up migration.

The `AdminAuditLog` append-only trigger is the only structural exception: the
Phase 11b archive job temporarily drops `admin_audit_log_no_update` and
`admin_audit_log_no_delete`, moves rows >2 years old to R2, and recreates the
trigger inside the same transaction.

## Soft delete

`SOFT_DELETED_MODELS` in `extensions/soft-delete.ts` lists every model that
gets a `deletedAt` column. The Prisma client extension:

- Adds `WHERE deletedAt IS NULL` to `findFirst`, `findMany`, `findUnique`,
  `count`, `aggregate`, `groupBy`.
- Rewrites `delete` / `deleteMany` to an `update` that sets `deletedAt =
  now()`.

To bypass the extension (admin views, GDPR exports), instantiate a raw
`PrismaClient` without calling `withSoftDelete(...)`. Phase 11b exposes this
as a separately injected `RawPrismaService`.

The partial indexes (`<Model>_active_idx`) are created by raw SQL appended to
the init migration; they make `WHERE deletedAt IS NULL` queries scan only the
live rows.

## Encryption

`UserIntegration.encryptedTokens` stores AES-256-GCM ciphertext for OAuth
access + refresh tokens. Use `encryptTokens(...)` / `decryptTokens(...)` from
`src/prisma/encryption.ts`. Buffer layout: `[12B iv][16B authTag][N B ciphertext]`.

In production, `TOKEN_ENCRYPTION_KEY` must be set to base64 of exactly 32
bytes. The helpers throw on absence in production and fall back to a
deterministic dev key (with an `[insecure]` warning) in development.

Generate a fresh key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Seeding in CI

`db:seed` is safe to run on every CI test setup because every operation uses
`upsert`. The seed writes:

- 2 `SystemSetting` rows (`rate_limits`, `ai_budget`).
- The full permission catalog (~25 rows) and the role→permission mapping
  table.
- A `FeatureFlag` row per key exported by `@app/types#FEATURE_FLAG_KEYS`.
  Phase 0 exports an empty list; Phase 7+ adds real keys.
- Three demo communities (`General`, `Math Teachers`, `Language Arts`).
- A dev superadmin only when `ADMIN_BOOTSTRAP_EMAIL` is set.

Set `ADMIN_BOOTSTRAP_EMAIL=dev-admin@local` in `.env` for local development.
Leave it unset in CI to keep test fixtures deterministic.
