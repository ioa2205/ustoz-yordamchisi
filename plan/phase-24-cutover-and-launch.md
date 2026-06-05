# Phase 24 — Cutover Plan + Post-Launch Checklist

> Token cost: **small-medium** (~20–40k). Mostly a runbook.

## Prerequisites
- Phases completed: 0–23.

## Context for fresh session

The new system is deployed to staging. Data migration is rehearsed. Observability + alerts are live. This phase ships the actual cutover, with a tight rollback path and a checklist that survives panic.

## Goal
- A scheduled cutover window with explicit go/no-go criteria.
- DNS flipped, traffic on the new system, legacy in read-only standby.
- Beta-user comms sent ahead of cutover; full user comms sent after.
- A 72-hour post-launch monitoring shift with predefined response playbooks.
- A `rollback.md` that any on-call engineer can execute in under 15 minutes.

## Deliverables (checklist)

### Pre-cutover (T-7 days)
- [ ] Freeze new feature merges on the legacy system. Only bug fixes.
- [ ] Run a full migration rehearsal against a fresh staging environment using a one-day-old prod snapshot. Time every step.
- [ ] Confirm Grafana dashboards on the new system show realistic traffic (synthetic load).
- [ ] Confirm Sentry release for `v1.0.0` is wired, source maps uploaded.
- [ ] Confirm all secrets present in Fly production app secrets.
- [ ] Confirm `api.ustoz-yordamchisi.uz`, `ustoz-yordamchisi.uz`, and `www.*` stay Cloudflare-proxied. Proxied records use Cloudflare's uneditable automatic 300s TTL; budget five minutes for public verification.
- [ ] Beta announcement email sent to existing teachers: "We're upgrading … expect a 30-min downtime on <date>."
- [ ] On-call rotation defined for the cutover window + 72h after.

### Pre-cutover (T-24 hours)
- [ ] Final migration dry-run against a fresh snapshot.
- [ ] Verify reconcile passes.
- [ ] Confirm rollback plan rehearsed (see below).
- [ ] Confirm all team members have Fly + Cloudflare + DB credentials.
- [ ] Print the runbook. Yes, actually.

### Cutover window (T = 0)
- [ ] **00:00** — Announce maintenance start on the marketing site banner. Disable login + writes on legacy via a feature flag (we keep read access for safety).
- [ ] **00:01** — Snapshot the legacy DB (Fly Postgres snapshot is fine).
- [ ] **00:05** — Run the final delta migration. Reconcile.
- [ ] **00:15** — Smoke-test against the new system using the smoke account (`POST /auth/login`, `GET /dashboard`, generate a quick lesson plan).
- [ ] **00:20** — Flip Cloudflare DNS for `api.ustoz-yordamchisi.uz` and root `ustoz-yordamchisi.uz` to the new Fly apps. Cloudflare proxy on; orange cloud.
- [ ] **00:25** — Verify in browsers: open the site in incognito; log in with a real teacher account.
- [ ] **00:30** — Remove the maintenance banner. Send "Welcome to v2" email.
- [ ] **00:30 → 03:00** — Active monitoring. Tail Sentry, Grafana. Pin a triage channel.

### Go / no-go criteria
- [ ] Migration reconcile mismatches > 1 % → NO-GO (rollback).
- [ ] Smoke tests fail on the new system → NO-GO.
- [ ] AI service health check failing → NO-GO.
- [ ] Cloudflare proxy not serving → NO-GO.

### Rollback path
- [x] [`docs/rollback.md`](../docs/rollback.md):
  1. Flip Cloudflare DNS back to the legacy app.
  2. Verify the legacy path every 15 s for up to five minutes. Cloudflare-proxied records use automatic 300 s TTL.
  3. Re-enable writes on the legacy app.
  4. Communicate "we hit a snag and fully reverted; we will investigate before rescheduling."
  5. Forensics: snapshot the new system's state for diagnosis; do not delete.
- [ ] Time to rollback target: ≤ 15 minutes from decision.

### Post-cutover (T + 0..72h)
- [ ] On-call engineer monitors Sentry hourly for the first 4h, then every 4h for 72h.
- [ ] Watch the `5xx_rate`, `p95_ai_request_duration_ms`, `bullmq_dead_letter_total` dashboards.
- [ ] Spot-check 20 random user accounts: log in, view dashboard, view a lesson, no errors.
- [ ] Audit: every user who logged in within the last 24h pre-cutover should be able to log in. Run a query 24h post-cutover; flag any who haven't.
- [ ] Audit AI cost: confirm `AI_DAILY_BUDGET_USD` is sane. If overshooting, throttle.
- [ ] Run reconcile against legacy (still read-only) and new — final assurance no rows were missed.

### Post-launch hardening (T + 1 week)
- [ ] Legacy backend taken offline. Snapshot retained for 90 days.
- [ ] Keep Cloudflare records proxied with automatic TTL.
- [ ] Post-mortem doc: what went well, what didn't, action items.
- [ ] Update [`docs/runbook.md`](../docs/runbook.md) with anything learned.

### Public launch
- [ ] If beta cutover smooth, schedule public launch 2 weeks after for new acquisition.
- [ ] Plausible analytics on marketing site live.
- [ ] Press kit ready (logo, screenshots, founder bio).

## Implementation guidance

- **Don't cutover on a Friday.** Don't cutover at 5pm. Tuesday morning local time is correct.
- **Have one person making decisions.** Group decisions during a cutover slow everything down.
- **Pre-write the user comms.** Don't compose them under pressure.
- **Keep legacy in read-only for 7 days.** A teacher who hits "where's my data" can be told "we have a copy; we'll restore it." Throwing legacy away day 1 is rookie.
- **Budget mismatch is the most common silent failure.** AI cost can spike when migrated users return en masse and discover new features.

## Success criteria

- All users can log in.
- AI cost in line with pre-cutover projections.
- p95 latency on `/dashboard` < 1.5 s.
- Sentry error rate < 0.5 % over 72h.
- Reconcile shows zero diff.

## Anti-goals
- Do not announce the launch before the cutover is verified.
- Do not roll forward through problems. If go/no-go fails, roll back, regroup.

## Handoff
After this phase, you are in production. The post-launch is steady-state operations: dashboards, alerts, weekly Renovate, monthly security checks, quarterly token rotations.
