# Security Rollout

## CSP

Set `CSP_REPORT_ONLY=true` on staging first. Review browser violations in Sentry for 24 hours,
fix unexpected sources, then set `CSP_REPORT_ONLY=false` and deploy again. Run Mozilla Observatory
against staging after promotion. The backend and frontend both expose the toggle so the rollout is
reversible without code changes.

Plausible loads only when both `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` and
`NEXT_PUBLIC_PLAUSIBLE_SCRIPT_INTEGRITY` are set. Copy `NEXT_PUBLIC_PLAUSIBLE_SCRIPT_SRC` from the
site's Plausible installation snippet. Refresh the SHA-384 value whenever that script changes.

## Rate Limits

The installed launch baseline is:

| Bucket                   | Limit      | Tracker |
| ------------------------ | ---------- | ------- |
| Default HTTP             | 60/minute  | IP      |
| Authentication           | 10/minute  | IP      |
| AI generation            | 30/minute  | User id |
| ClassScribe audio chunks | 100/second | User id |

The repository contains the Phase 20 instrumentation, but it does not contain live staging p99
traffic. Before public launch, compare rejected-request counts and p99 traffic for seven days. Raise
limits when legitimate p99 traffic approaches 70% of a bucket, and lower them only after verifying
the affected UX in staging.
