# Dual-write fallback

The default launch path is a short read-only cutover. Use dual-write only when a staging
rehearsal shows that the read-only window is too long for teachers.

## Shape

1. Keep the legacy API as the read path for seven days.
2. Add a legacy write-side proxy after each successful mutation. The proxy calls the matching
   new API endpoint with an idempotency key derived from the legacy table and primary key.
3. Put failed forwards on a durable retry queue. Never roll back a successful legacy request
   because the shadow write failed.
4. Reconcile nightly and alert on count drift, quarantined rows, or retry age above 15 minutes.
5. Flip reads only after 24 hours with zero drift and an empty retry queue.

## Guardrails

- Encrypt OAuth token payloads before they leave the legacy boundary.
- Redact passwords, verification codes, access tokens, and refresh tokens from logs.
- Preserve legacy IDs in the new API payloads so retries remain idempotent.
- Version proxy payloads. A replay worker must know which mapper produced a queued event.
- Keep the one-shot migration as the baseline load; dual-write only carries deltas.

## Exit

After the read flip, leave the legacy system read-only for seven days. Keep forwarding disabled
but retain the retry audit log until the safety window closes.
