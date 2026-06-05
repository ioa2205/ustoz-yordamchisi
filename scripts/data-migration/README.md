# Legacy data migration

This one-shot TypeScript runner moves the legacy SQLAlchemy Postgres data into the Prisma schema.
It preserves legacy primary keys, upserts idempotently, checkpoints each source table, encrypts
integration tokens, and quarantines malformed rows or foreign-key failures.

Deploy `backend/prisma/migrations/20260601000001_add_migration_quarantine` before running it.

## Staging rehearsal

Run this at least 24 hours before production cutover against a recent production snapshot:

```bash
LEGACY_DATABASE_URL=postgres://legacy-snapshot \
DATABASE_URL=postgres://staging-new \
TOKEN_ENCRYPTION_KEY=<staging-key> \
pnpm data:migrate migrate all --dry-run --report scripts/data-migration/staging-dry-run.json

pnpm data:migrate migrate all --report scripts/data-migration/staging-run.json
pnpm data:reconcile --report scripts/data-migration/staging-reconciliation.json
```

Record the runtime and inspect `MigrationQuarantine`. A production cutover requires zero
quarantined rows or an explicitly reviewed exception list.

Use `--resume` for deltas or after an interrupted run. `--from-id` is deliberately task-scoped:

```bash
pnpm data:migrate migrate grades --resume --from-id grades=<legacy-id>
```

## Production cutover

`cutover.ts` requires JSON command arrays for provider-specific operations. Arrays are executed
without a shell. Follow `docs/cutover.md`; keep `docs/rollback.md` printed beside it.

```bash
CUTOVER_ENABLE_LEGACY_READ_ONLY_CMD='["legacy-admin","readonly","enable"]'
CUTOVER_SNAPSHOT_LEGACY_CMD='["legacy-admin","snapshot","create"]'
CUTOVER_FLIP_DNS_CMD='["node","scripts/cloudflare-dns.mjs","apply","new"]'
CUTOVER_VERIFY_DNS_CMD='["node","scripts/cloudflare-dns.mjs","verify","new"]'
CUTOVER_ENABLE_NEW_WRITES_CMD='["new-admin","readonly","disable"]'
CUTOVER_DISABLE_NEW_WRITES_CMD='["new-admin","readonly","enable"]'
CUTOVER_NEW_API_URL=https://ta-backend.fly.dev/api/v1
CUTOVER_PUBLIC_API_URL=https://api.ustoz-yordamchisi.uz/api/v1
CUTOVER_AI_READY_URL=https://ta-ai.fly.dev/v1/health/ready
CUTOVER_EXPECT_RELEASE=<full-backend-git-sha>
CUTOVER_CONFIRMED_TOKEN_KEY_SHA256=<sha256-of-base64-token-key>
pnpm data:cutover
```

Run `pnpm data:cutover --dry-run` first. The orchestrator enables legacy read-only mode, snapshots
legacy, runs the delta migration and reconcile, probes AI, enables v2 writes, smokes the direct new
backend (including lesson generation), flips and verifies DNS, then verifies the release-aware
public path. Any failure after enabling v2 writes invokes the disable-writes hook. The legacy
deployment remains read-only for seven days after a successful cutover.
