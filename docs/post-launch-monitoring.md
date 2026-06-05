# Post-Launch Monitoring

Keep the legacy system read-only for the full 72-hour watch and until the seven-day retirement
checkpoint. Use `docs/rollback.md` for a launch regression that needs traffic returned to legacy.

## Cadence

| Window                 | Check frequency  |
| ---------------------- | ---------------- |
| `T+0` through `T+4h`   | Every hour       |
| `T+4h` through `T+72h` | Every four hours |

At every check, record the timestamp, operator, release SHA, and any incident link in the triage
channel.

## Dashboard Checks

- System dashboard: HTTP 5xx rate and `/dashboard` p95 latency.
- AI dashboard: AI request p95 latency, error count, estimated hourly cost, and token rate.
- Queue alert: `bullmq_dead_letter_total`.
- Sentry: new issues and error rate by release.

Escalate when:

- `/dashboard` p95 latency is `>= 1.5s`.
- Sentry error rate is `>= 0.5%`.
- HTTP 5xx rate is `>= 1%` for five minutes.
- AI request p95 is `>= 30s` for ten minutes.
- `bullmq_dead_letter_total` increases.
- AI cost is materially above the pre-cutover projection.

## Response Playbooks

| Signal               | First response                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Login failures       | Check backend readiness, Sentry, JWT secrets, and migrated bcrypt re-hash logs. Roll back for broad impact.        |
| Missing teacher data | Keep legacy read-only, run reconciliation, inspect `MigrationQuarantine`, and snapshot both systems before repair. |
| Elevated 5xx         | Compare release SHA, trace request IDs, and use `docs/rollback.md` for a launch regression.                        |
| Slow or failing AI   | Check `ta-ai`, Gemini errors, budget, and queue backlog. Disable AI entry points or throttle before broad impact.  |
| Dead-letter growth   | Inspect `/admin/ops/queues`; retry only understood failures. Drain only a confirmed poison backlog.                |
| Cost spike           | Confirm `AI_DAILY_BUDGET_USD`, inspect `/admin/ai`, and throttle or disable expensive AI paths.                    |

## Account Spot Checks

During the first 24 hours, check 20 pre-approved beta accounts across recently active teachers.
Verify login, dashboard load, and lesson visibility. Use support impersonation for view-only checks
when a teacher is not participating; never collect user passwords.

## T+24 Login Audit

Run this query against the new production database. Replace `<cutover timestamp>` with an ISO-8601
timestamp. It returns users active during the 24 hours before cutover who have not logged in after
cutover.

```sql
SELECT id, email, "lastLoginAt"
FROM "User"
WHERE "deletedAt" IS NULL
  AND status = 'ACTIVE'
  AND "lastLoginAt" >= TIMESTAMPTZ '<cutover timestamp>' - INTERVAL '24 hours'
  AND "lastLoginAt" < TIMESTAMPTZ '<cutover timestamp>'
ORDER BY "lastLoginAt" DESC;
```

Investigate the result as a support queue. Do not assume every returned user attempted to log in.

## T+72 Final Assurance

```bash
pnpm data:reconcile --report scripts/data-migration/post-launch-reconciliation.json
```

- [ ] Reconciliation has zero unexplained diffs.
- [ ] `MigrationQuarantine` has zero unreviewed rows.
- [ ] AI cost is within the approved budget.
- [ ] Sentry error rate stayed below `0.5%`.
- [ ] `/dashboard` p95 stayed below `1.5s`.

## T+7 Days

- [ ] Take a final legacy snapshot and retain it for 90 days.
- [ ] Take the legacy backend offline.
- [ ] Keep the Cloudflare records proxied with automatic TTL.
- [ ] Write the post-mortem and update `docs/runbook.md` with anything learned.
