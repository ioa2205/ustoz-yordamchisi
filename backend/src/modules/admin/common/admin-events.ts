/**
 * Redis pub/sub channel for cross-instance admin events. The admin Socket.io
 * gateway (Phase 17b consumer) subscribes and relays these to connected admins;
 * sub-modules publish to it.
 */
export const ADMIN_EVENTS_CHANNEL = 'admin:events'

/** Redis stream holding recent anomaly detections (7-day retention). */
export const ADMIN_ANOMALY_STREAM = 'admin:anomalies'

export type AdminEvent =
  | {
      type: 'impersonation.started'
      impersonationSessionId: string
      impersonatorId: string
      targetUserId: string
      at: string
    }
  | { type: 'impersonation.ended'; impersonationSessionId: string; at: string }
  | { type: 'anomaly.detected'; anomalyId: string; kind: string; severity: string; at: string }
  | { type: 'flag.changed'; key: string; at: string }
  | { type: 'export.progress'; jobId: string; progress: number; at: string }
