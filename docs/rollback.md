# Legacy Cutover Rollback

For the independent Railway idle-mode switch, see
[idle-mode rollback and verification](railway-idle-investigation.md#tests-and-rollback).

Use this card when a cutover go/no-go gate fails or the incident commander calls a rollback. Target:
restore legacy traffic and legacy writes within 15 minutes. Do not delete or mutate the new system
after the rollback.

## Before The Window

- [ ] Fill and rehearse `.env.cutover` from `docs/cutover.md`.
- [ ] Confirm `CUTOVER_DISABLE_NEW_WRITES_CMD`, `CUTOVER_DISABLE_LEGACY_READ_ONLY_CMD`, and
      `CUTOVER_SNAPSHOT_NEW_CMD` are real, tested commands.
- [ ] Run `pnpm dns:cutover verify legacy` before the rehearsal.
- [ ] Print this card.

## Execute

Record the rollback decision time: `<HH:MM>`.

```bash
source .env.cutover

# 1. Stop writes on v2 to prevent a split-brain window.
pnpm cutover:hook CUTOVER_DISABLE_NEW_WRITES_CMD

# 2. Send traffic back to legacy and confirm the Cloudflare records.
pnpm dns:cutover apply legacy
pnpm dns:cutover verify legacy

# 3. Re-enable legacy writes.
pnpm cutover:hook CUTOVER_DISABLE_LEGACY_READ_ONLY_CMD

# 4. Preserve the failed new-system state for forensics.
pnpm cutover:hook CUTOVER_SNAPSHOT_NEW_CMD
```

Cloudflare proxied records use automatic 300-second TTL. Verify the legacy application from an
incognito browser and run the legacy health probe every 15 seconds for up to five minutes. Do not
assume a 60-second propagation window.

```bash
curl --fail --silent --show-error --max-time 5 "$LEGACY_HEALTH_URL"
```

## Communicate

Post the rollback banner and email from `docs/launch-comms.md`. Include the next update time. Do not
announce a new attempt date during the incident.

## Confirm

- [ ] Legacy login works with the smoke account.
- [ ] A known legacy write succeeds.
- [ ] V2 remains read-only.
- [ ] Cloudflare remains proxied.
- [ ] The new database snapshot identifier is recorded in the incident log.
- [ ] The final rollback completion time is recorded.
- [ ] The incident commander schedules a forensic review before another attempt.
