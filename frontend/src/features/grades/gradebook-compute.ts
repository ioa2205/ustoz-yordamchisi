import type { Assignment, Grade, GradeCategory } from '@app/types'

export function gradeKey(assignmentId: string, studentId: string): string {
  return `${assignmentId}:${studentId}`
}

/**
 * Decide what a committed cell edit should do:
 * - `noop`   — value unchanged
 * - `upsert` — previously empty cell → POST /grades (no reason)
 * - `reason` — changing an already-graded cell → reason modal → PATCH /grades/:id
 */
export function classifyEdit(
  prevScore: number | null | undefined,
  newScore: number | null,
): 'noop' | 'upsert' | 'reason' {
  const prev = prevScore ?? null
  if (newScore === prev) return 'noop'
  return prev !== null ? 'reason' : 'upsert'
}

/** Build a fast lookup of grades by (assignment, student). */
export function buildGradeMap(grades: Grade[]): Map<string, Grade> {
  const map = new Map<string, Grade>()
  for (const g of grades) map.set(gradeKey(g.assignmentId, g.studentId), g)
  return map
}

const NONE = '__none__'

/**
 * Weighted average (0–100) for a student, using `GradeCategory.weight`. Each
 * category contributes the student's mean percentage on its graded assignments;
 * categories are combined by weight. Uncategorized assignments form one bucket
 * with weight 1. Returns null when the student has no graded work.
 *
 * Display-only — the authoritative computation lives server-side (anti-goal:
 * no client formula engine).
 */
export function weightedAverage(
  studentId: string,
  assignments: Assignment[],
  gradeMap: Map<string, Grade>,
  categories: GradeCategory[],
): number | null {
  const weightByCat = new Map<string, number>()
  for (const c of categories) weightByCat.set(c.id, c.weight)

  const sums = new Map<string, { pct: number; count: number }>()
  for (const a of assignments) {
    const g = gradeMap.get(gradeKey(a.id, studentId))
    if (!g || g.score === null || g.score === undefined) continue
    if (!a.maxScore) continue
    const catId = a.categoryId ?? NONE
    const bucket = sums.get(catId) ?? { pct: 0, count: 0 }
    bucket.pct += (g.score / a.maxScore) * 100
    bucket.count += 1
    sums.set(catId, bucket)
  }

  if (sums.size === 0) return null

  let weightedSum = 0
  let totalWeight = 0
  for (const [catId, { pct, count }] of sums) {
    const avg = pct / count
    const weight = catId === NONE ? 1 : weightByCat.get(catId) ?? 1
    weightedSum += avg * weight
    totalWeight += weight
  }
  if (totalWeight === 0) return null
  return Math.round(weightedSum / totalWeight)
}

export interface HeatmapThresholds {
  low: number
  mid: number
}

export const DEFAULT_THRESHOLDS: HeatmapThresholds = { low: 60, mid: 75 }

export type HeatTone = 'low' | 'mid' | 'high'

/**
 * Which soft tint a score cell wears against the thresholds: red, amber or
 * green. The number itself stays ink, so every cell keeps its contrast.
 */
export function heatTone(
  score: number | null | undefined,
  maxScore: number,
  thresholds: HeatmapThresholds,
): HeatTone | undefined {
  if (score === null || score === undefined || !maxScore) return undefined
  const pct = (score / maxScore) * 100
  if (pct < thresholds.low) return 'low'
  if (pct < thresholds.mid) return 'mid'
  return 'high'
}
