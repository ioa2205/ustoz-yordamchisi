export interface AiCostRow {
  key: string
  costUsd: number
  inputTokens: number
  outputTokens: number
  callCount: number
}

export interface AiCostsResult {
  range: string
  groupBy: 'feature' | 'model' | 'user'
  totalCostUsd: number
  rows: AiCostRow[]
}

export interface AiTopUser {
  userId: string | null
  email: string | null
  costUsd: number
  callCount: number
}

export interface AiBudgetOverrideResult {
  date: string
  newBudgetUsd: number
  reason: string
  setAt: string
}
