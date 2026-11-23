import type { AttendanceRecord, RiskLevel, RiskScore, Student } from '@app/types'

export type StudentSort = 'name' | 'attendance' | 'average' | 'risk'

export interface EnrichedStudent {
  student: Student
  riskLevel: RiskLevel | null
  attendancePct: number | null
  averagePct: number | null
}

const RISK_WEIGHT: Record<RiskLevel, number> = {
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Extracts risk level plus attendance and performance percentages from a `RiskScore`. */
export function extractRiskMetrics(score: RiskScore | undefined): {
  riskLevel: RiskLevel | null
  attendancePct: number | null
  averagePct: number | null
} {
  if (!score) {
    return { riskLevel: null, attendancePct: null, averagePct: null }
  }
  const factors = score.factors as {
    attendance?: { rate?: unknown }
    recentPerformance?: { average?: unknown }
  } | null
  const rawAtt = asNumber(factors?.attendance?.rate)
  const attendancePct =
    rawAtt === null ? null : Math.round(rawAtt <= 1 && rawAtt > 0 ? rawAtt * 100 : rawAtt)
  const rawAvg = asNumber(factors?.recentPerformance?.average)
  const averagePct = rawAvg === null ? null : Math.round(rawAvg)

  return {
    riskLevel: score.level ?? score.riskLevel ?? null,
    attendancePct,
    averagePct,
  }
}

/** Sorts class roster rows deterministically by the chosen sort column. */
export function sortStudents(
  rows: readonly EnrichedStudent[],
  sort: StudentSort,
): EnrichedStudent[] {
  const byName = (a: EnrichedStudent, b: EnrichedStudent) =>
    a.student.fullName.localeCompare(b.student.fullName)

  return [...rows].sort((a, b) => {
    if (sort === 'name') return byName(a, b)
    if (sort === 'attendance') {
      if (a.attendancePct === null && b.attendancePct === null) return byName(a, b)
      if (a.attendancePct === null) return 1
      if (b.attendancePct === null) return -1
      return a.attendancePct - b.attendancePct || byName(a, b)
    }
    if (sort === 'average') {
      if (a.averagePct === null && b.averagePct === null) return byName(a, b)
      if (a.averagePct === null) return 1
      if (b.averagePct === null) return -1
      return a.averagePct - b.averagePct || byName(a, b)
    }
    const wa = a.riskLevel ? RISK_WEIGHT[a.riskLevel] : 0
    const wb = b.riskLevel ? RISK_WEIGHT[b.riskLevel] : 0
    return wb - wa || byName(a, b)
  })
}

/** Summarizes a student's attendance records inside one classroom. */
export function summarizeStudentAttendance(
  records: readonly AttendanceRecord[],
  classroomId: string,
): {
  present: number
  late: number
  absent: number
  excused: number
  total: number
  ratePct: number | null
} {
  const scoped = records.filter((record) => record.classroomId === classroomId)
  let present = 0
  let late = 0
  let absent = 0
  let excused = 0
  for (const record of scoped) {
    if (record.status === 'PRESENT') present += 1
    else if (record.status === 'LATE') late += 1
    else if (record.status === 'ABSENT') absent += 1
    else if (record.status === 'EXCUSED') excused += 1
  }
  const total = scoped.length
  const ratePct = total > 0 ? Math.round(((present + late) / total) * 100) : null
  return { present, late, absent, excused, total, ratePct }
}

export interface ParsedBulkStudent {
  fullName: string
  email?: string
  parentEmail?: string
}

/** Parses pasted text or CSV lines (`fullName,email,parentEmail`). */
export function parseBulkStudents(text: string): ParsedBulkStudent[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [fullName, email, parentEmail] = line.split(',').map((part) => part.trim())
      const out: ParsedBulkStudent = { fullName: fullName ?? '' }
      if (email) out.email = email
      if (parentEmail) out.parentEmail = parentEmail
      return out
    })
    .filter((student) => student.fullName.length > 0)
}
