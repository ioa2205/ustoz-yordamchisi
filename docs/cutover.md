# Beta Production Cutover

Use this runbook for the one-time legacy-to-v2 beta cutover. Schedule the window for a Tuesday
morning in `Asia/Tashkent`. Do not cut over on Friday or near the end of the working day.

The incident commander is the only go/no-go decision maker. The primary operator runs commands.
The secondary operator watches Grafana, Sentry, Cloudflare, and the incident log.

## Fill In Before T-7 Days

| Item                                    | Value                |
| --------------------------------------- | -------------------- |
| Cutover date and time (`Asia/Tashkent`) | `<YYYY-MM-DD HH:MM>` |
| Incident commander                      | `<name and phone>`   |
| Primary operator                        | `<name and phone>`   |
| Secondary operator                      | `<name and phone>`   |
| Triage channel                          | `<channel URL>`      |
| Legacy DB snapshot command owner        | `<name>`             |
| Legacy API DNS target                   | `<legacy hostname>`  |
| Legacy frontend DNS target              | `<legacy hostname>`  |
| New release SHA                         | `<git SHA>`          |
| Printed runbook location                | `<location>`         |

Keep `.env.cutover` local and access-controlled. It is gitignored. It must contain the production
database URLs, smoke account credentials, Cloudflare credentials, and real provider commands used
by the orchestrator:

```bash
export TOKEN_ENCRYPTION_KEY='<production base64 key>'
export CUTOVER_CONFIRMED_TOKEN_KEY_SHA256='<sha256 of TOKEN_ENCRYPTION_KEY>'
export LEGACY_DATABASE_URL='<legacy production database URL>'
export DATABASE_URL='<new production database URL>'
export DIRECT_URL='<new production direct database URL>'
export CUTOVER_EXPECT_RELEASE='<full backend GIT_SHA>'
export CUTOVER_NEW_API_URL='https://ta-backend.fly.dev/api/v1'
export CUTOVER_PUBLIC_API_URL='https://api.ustoz-yordamchisi.uz/api/v1'
export CUTOVER_AI_READY_URL='https://ta-ai.fly.dev/v1/health/ready'
export LEGACY_HEALTH_URL='<legacy public health URL>'
export SMOKE_EMAIL='<smoke teacher email>'
export SMOKE_PASSWORD='<smoke teacher password>'

export CUTOVER_ENABLE_LEGACY_READ_ONLY_CMD='["legacy-admin","readonly","enable"]'
export CUTOVER_DISABLE_LEGACY_READ_ONLY_CMD='["legacy-admin","readonly","disable"]'
export CUTOVER_SNAPSHOT_LEGACY_CMD='["legacy-admin","snapshot","create"]'
export CUTOVER_SNAPSHOT_NEW_CMD='["new-admin","snapshot","create"]'
export CUTOVER_ENABLE_NEW_WRITES_CMD='["new-admin","readonly","disable"]'
export CUTOVER_DISABLE_NEW_WRITES_CMD='["new-admin","readonly","enable"]'
export CUTOVER_FLIP_DNS_CMD='["node","scripts/cloudflare-dns.mjs","apply","new"]'
export CUTOVER_VERIFY_DNS_CMD='["node","scripts/cloudflare-dns.mjs","verify","new"]'

export CLOUDFLARE_API_TOKEN='<DNS edit token>'
export CLOUDFLARE_ZONE_ID='<zone id>'
export CLOUDFLARE_DNS_RECORDS_JSON='[{"id":"<api record id>","name":"api.ustoz-yordamchisi.uz","type":"CNAME","legacyContent":"<legacy api target>","newContent":"ta-backend.fly.dev"},{"id":"<root record id>","name":"ustoz-yordamchisi.uz","type":"CNAME","legacyContent":"<legacy frontend target>","newContent":"ta-frontend.fly.dev"},{"id":"<www record id>","name":"www.ustoz-yordamchisi.uz","type":"CNAME","legacyContent":"<legacy frontend target>","newContent":"ta-frontend.fly.dev"}]'
```

Replace the example command arrays with executable provider commands during the rehearsal. Never
use a placeholder or a no-op in production.

## Cloudflare TTL Reality

The public records remain proxied (orange cloud) throughout the cutover. Cloudflare documents that
proxied records use an automatic 300-second TTL and that the value cannot be edited. Do not switch
the records to DNS-only merely to force a 60-second TTL. Budget five minutes for verification and
use the release-aware public smoke probe instead of assuming propagation after 60 seconds.

Reference: [Cloudflare DNS TTL documentation](https://developers.cloudflare.com/dns/manage-dns-records/reference/ttl/).

## T-7 Days

- [ ] Freeze feature merges on the legacy system. Accept bug fixes only.
- [ ] Rehearse the full migration against a fresh staging environment using a one-day-old
      production snapshot. Time each step.
- [ ] Run synthetic load and confirm the System, AI, and Realtime Grafana dashboards receive
      realistic data.
- [ ] Confirm the Sentry release for the launch SHA and frontend source maps.
- [ ] Run `flyctl secrets list --app ta-backend`, `ta-frontend`, and `ta-ai`; compare with
      `docs/secrets.md`.
- [ ] Fill `.env.cutover`, run `pnpm dns:cutover show`, and verify every configured record is
      proxied.
- [ ] Send the beta announcement from `docs/launch-comms.md`.
- [ ] Publish the cutover and 72-hour on-call rotation.

## T-24 Hours

- [ ] Restore a fresh legacy snapshot into staging and rerun the migration dry-run.
- [ ] Run `pnpm data:reconcile --report scripts/data-migration/staging-reconciliation.json`.
- [ ] Require zero unexplained diffs and zero unreviewed quarantine rows.
- [ ] Run `pnpm dns:cutover apply new --dry-run` and `pnpm dns:cutover verify legacy`.
- [ ] Rehearse `docs/rollback.md` and record the elapsed time. Target: 15 minutes or less.
- [ ] Confirm the operators can use Fly, Cloudflare, Supabase, Grafana, Sentry, and the triage
      channel.
- [ ] Print this runbook and `docs/rollback.md`.

## Go / No-Go

Stop and use `docs/rollback.md` when any of these conditions is true:

- Reconciliation has any unexplained diff. A mismatch above 1% is an immediate rollback.
- `MigrationQuarantine` contains an unreviewed row.
- The direct new-system smoke test fails.
- AI readiness fails.
- Cloudflare records do not verify as proxied and pointed at the new targets.
- The release-aware public smoke probe does not converge within five minutes.

Do not roll forward through a failed gate.

## Cutover Window

| Relative time | Owner                 | Action                                                                                                                                        |
| ------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `00:00`       | Incident commander    | Post the maintenance banner and maintenance-start message from `docs/launch-comms.md`.                                                        |
| `00:01`       | Primary operator      | Run `source .env.cutover`, then `pnpm data:cutover`.                                                                                          |
| `00:01`       | Orchestrator          | Enable legacy read-only mode and snapshot the legacy database.                                                                                |
| `00:05`       | Orchestrator          | Run the final delta migration and reconciliation.                                                                                             |
| `00:15`       | Orchestrator          | Probe AI readiness, enable new-system writes, and run login, `/auth/me`, and lesson-generation smoke checks directly against the new backend. |
| `00:20`       | Orchestrator          | Point Cloudflare at the new Fly apps, keep proxying on, verify record state, and poll the public API until the expected release answers.      |
| `00:25`       | Primary operator      | Open an incognito browser, log in with a real beta teacher account, open the dashboard, and open a lesson.                                    |
| `00:30`       | Incident commander    | Remove the maintenance banner and send the welcome message from `docs/launch-comms.md`.                                                       |
| `00:30-03:00` | Primary and secondary | Keep Grafana and Sentry open. Record checks in the triage channel.                                                                            |

The orchestrator exits before DNS changes if migration, reconciliation, AI readiness, or the direct
smoke test fails. After enabling new-system writes, any failure triggers the
`CUTOVER_DISABLE_NEW_WRITES_CMD` safety hook. If it exits after DNS changes, immediately start
`docs/rollback.md`. Treat an error during the DNS command as a possible partial flip and roll back.

## After The Window

Follow `docs/post-launch-monitoring.md` for the 72-hour watch. Keep the legacy backend read-only for
seven days. Do not delete either database or its snapshots during the watch.
