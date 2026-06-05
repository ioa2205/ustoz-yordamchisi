# Launch Checklist

The one-time legacy migration cutover uses `docs/cutover.md`. Keep `docs/rollback.md` printed beside
it and follow `docs/post-launch-monitoring.md` for the 72-hour watch.

## Beta Cutover

- [ ] Schedule a Tuesday morning cutover in `Asia/Tashkent` with one incident commander.
- [ ] Freeze legacy feature merges seven days before the window.
- [ ] Send the beta announcement from `docs/launch-comms.md`.
- [ ] Rehearse the full migration and `docs/rollback.md` against fresh snapshots.
- [ ] Fill the gitignored `.env.cutover` and verify `pnpm dns:cutover verify legacy`.
- [ ] Confirm Fly, Cloudflare, Supabase, Grafana, Sentry, and triage-channel access.
- [ ] Print `docs/cutover.md` and `docs/rollback.md`.

## Public Launch

- [ ] Promote staging CSP from report-only to enforced after a 24-hour violation review.
- [ ] Run Mozilla Observatory against staging and record a grade of B+ or higher.
- [ ] Run `pnpm audit --audit-level=high`, `pip-audit`, and `pnpm security:audit`.
- [ ] Review seven days of rate-limit and p99 traffic metrics.
- [ ] Exercise secret rotation in staging using `docs/secrets.md`.
- [ ] Schedule a third-party penetration test before public launch if budget allows.
- [ ] Record any accepted penetration-test findings with owner and remediation date.
- [ ] Verify Supabase Pro daily backups and seven-day PITR are enabled.
- [ ] Run the monthly restore drill from `docs/runbook.md`.
- [ ] Verify Upstash uses TLS (`rediss://`) and `allkeys-lru`.
- [ ] Confirm Cloudflare Full (strict) TLS and Fly certificates for public hostnames.
- [ ] Configure required reviewers on the GitHub `production` and `preview` environments.
- [ ] Confirm Plausible analytics is live on the marketing site.
- [ ] Prepare the press kit: logo, screenshots, and founder bio.
