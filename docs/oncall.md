# On-Call Incident Response

## Who

The primary on-call owns triage, mitigation, and the incident log. The secondary reviews risky
actions such as production rollback, database credential rotation, queue draining, or restore.
Assign an incident commander for any sustained customer-facing outage.

## What

Classify the incident before changing production:

| Severity | Example                                              | Response                                                        |
| -------- | ---------------------------------------------------- | --------------------------------------------------------------- |
| SEV-1    | Login unavailable, data loss risk, widespread outage | Page primary and secondary immediately; start an incident room. |
| SEV-2    | Major feature unavailable or elevated errors         | Page primary; escalate if not mitigated within 30 minutes.      |
| SEV-3    | Degraded non-critical path                           | Create an issue and schedule repair.                            |

## When

1. Acknowledge SEV-1 within 5 minutes and SEV-2 within 15 minutes.
2. Record UTC start time, affected surface, first alert, current release, and incident commander.
3. Post updates every 30 minutes until mitigation.
4. Create a follow-up review within two business days for SEV-1 and SEV-2.

## First Checks

1. Open Grafana alerts and the System dashboard.
2. Check `https://api.ustoz-yordamchisi.uz/api/v1/health/ready`.
3. Run `flyctl status --app <app>` and `flyctl checks list --app <app>`.
4. Compare Sentry issue volume by release.
5. Inspect Loki using `requestId` and follow `traceId` into Tempo.

## Mitigation Order

1. During the beta launch window or seven-day legacy standby, use `docs/rollback.md` for a broad
   launch regression that needs traffic returned to legacy.
2. Roll back the affected stateless service when the first bad release is clear.
3. Scale API or worker capacity when saturation is clear.
4. Drain a BullMQ queue only for a confirmed poison-job or runaway backlog incident.
5. Rotate a provider credential only when compromise or revocation is suspected.
6. Use the Supabase restore procedure only for confirmed database recovery needs.

See `docs/runbook.md` for commands and `docs/secrets.md` for rotation procedures.

## Launch Watch

For the first 72 hours after the beta cutover, follow `docs/post-launch-monitoring.md`. Check hourly
for the first four hours and every four hours afterward. Keep the legacy system read-only until the
seven-day retirement checkpoint.
