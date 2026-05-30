import type { QueueSummary } from '../ops/ops.types.js'

/** Persisted shape of `DailyMetric.data` (best-effort — keys may be absent). */
export type DailyMetricData = Partial<Record<string, number>>

export interface DashboardOverview {
  users: { total: number; last24h: number; last7d: number }
  activeUsers: { dau: number; wau: number; mau: number }
  activeClassrooms: number
  aiSpendMtdUsd: number
  topFeatures: Array<{ feature: string; count: number }>
  errorRate: number
  p95Ms: number
  metricsAsOf: string | null
}

export interface TrendPoint {
  date: string
  value: number
}

export interface TrendsResult {
  metric: string
  range: string
  points: TrendPoint[]
}

export interface SystemHealth {
  queues: QueueSummary[]
  deadLetterTotal: number
  redis: { usedMemory: string; usedMemoryPercent: number | null }
  postgres: { connections: number }
  aiService: { healthy: boolean; detail: string }
  sentry: { recentIssues: number | null }
  checkedAt: string
}

export interface AnomalyEntry {
  id: string
  at: string
  kind: string
  severity: string
  detail: string
}
