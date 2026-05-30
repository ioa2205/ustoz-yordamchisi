export interface QueueSummary {
  name: string
  depth: number
  active: number
  completed: number
  failed: number
  delayed: number
  paused: boolean
  deadLetter: number
}

export interface QueueJobInfo {
  id: string
  name: string
  state: string
  attemptsMade: number
  progress: number
  failedReason: string | null
  timestamp: string
}

export interface SlowQuery {
  query: string
  calls: number
  meanExecMs: number
  totalExecMs: number
}

export interface DbConnectionSummary {
  total: number
  byState: Record<string, number>
}

export interface CacheStats {
  usedMemory: string
  usedMemoryBytes: number
  maxMemoryBytes: number
  usedMemoryPercent: number | null
  connectedClients: number
  keyspaceHits: number
  keyspaceMisses: number
  hitRate: number | null
}
