import { Injectable } from '@nestjs/common'
import { AttendanceStatus, Prisma, RiskLevel } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service.js'

export interface RiskScoreResult {
  composite: number
  level: RiskLevel
  gradeTrendScore: number
  missingWorkScore: number
  attendanceScore: number
  recentPerformanceScore: number
  aiPredictionScore: number
  factors: Record<string, unknown>
}

@Injectable()
export class RiskScoringService {
  constructor(private readonly prisma: PrismaService) {}

  async computeAndPersist(classroomId: string, studentId: string): Promise<RiskScoreResult & { id: string; previousLevel: RiskLevel | null }> {
    const previous = await this.prisma.riskScore.findFirst({
      where: { classroomId, studentId },
      orderBy: { computedAt: 'desc' },
      select: { level: true },
    })
    const result = await this.compute(classroomId, studentId)
    const row = await this.prisma.riskScore.create({
      data: {
        classroomId,
        studentId,
        composite: result.composite,
        level: result.level,
        gradeTrendScore: result.gradeTrendScore,
        missingWorkScore: result.missingWorkScore,
        attendanceScore: result.attendanceScore,
        recentPerformanceScore: result.recentPerformanceScore,
        aiPredictionScore: result.aiPredictionScore,
        factors: result.factors as Prisma.InputJsonValue,
      },
    })
    return { ...result, id: row.id, previousLevel: previous?.level ?? null }
  }

  async compute(classroomId: string, studentId: string): Promise<RiskScoreResult> {
    const [gradeTrend, missingWork, attendance, recentPerformance] = await Promise.all([
      this.gradeTrendScore(classroomId, studentId),
      this.missingWorkScore(classroomId, studentId),
      this.attendanceScore(classroomId, studentId),
      this.recentPerformanceScore(classroomId, studentId),
    ])
    const aiPredictionScore = await this.aiPredictionScore()
    const composite = gradeTrend.score + missingWork.score + attendance.score + recentPerformance.score + aiPredictionScore
    return {
      composite,
      level: riskLevel(composite),
      gradeTrendScore: gradeTrend.score,
      missingWorkScore: missingWork.score,
      attendanceScore: attendance.score,
      recentPerformanceScore: recentPerformance.score,
      aiPredictionScore,
      factors: {
        gradeTrend,
        missingWork,
        attendance,
        recentPerformance,
        aiPrediction: { score: aiPredictionScore, max: 10 },
      },
    }
  }

  async gradeTrendScore(classroomId: string, studentId: string): Promise<{ score: number; description: string; currentAverage: number | null; priorAverage: number | null }> {
    const now = new Date()
    const last30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const prior30 = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000)
    const grades = await this.prisma.grade.findMany({
      where: {
        studentId,
        score: { not: null },
        assignment: { classroomId, assignedAt: { gte: prior30 } },
      },
      include: { assignment: true },
    })
    const current = grades.filter((g) => g.assignment.assignedAt >= last30)
    const prior = grades.filter((g) => g.assignment.assignedAt < last30)
    const currentAverage = averagePercent(current)
    const priorAverage = averagePercent(prior)
    if (currentAverage === null || priorAverage === null) {
      return { score: 0, description: 'insufficient_data', currentAverage, priorAverage }
    }
    const diff = currentAverage - priorAverage
    if (diff >= 5) return { score: 0, description: 'improving', currentAverage, priorAverage }
    if (diff >= -5) return { score: 10, description: 'stable', currentAverage, priorAverage }
    if (diff >= -15) return { score: 20, description: 'declining', currentAverage, priorAverage }
    return { score: 30, description: 'sharply_declining', currentAverage, priorAverage }
  }

  async missingWorkScore(classroomId: string, studentId: string): Promise<{ score: number; count: number; assignmentCount: number }> {
    const now = new Date()
    const cutoff = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000)
    const assignments = await this.prisma.assignment.findMany({
      where: { classroomId, isPublished: true, dueAt: { lt: now, gte: cutoff } },
      select: { id: true },
    })
    if (assignments.length === 0) return { score: 0, count: 0, assignmentCount: 0 }
    const grades = await this.prisma.grade.findMany({
      where: { studentId, assignmentId: { in: assignments.map((a) => a.id) }, score: { not: null } },
      select: { assignmentId: true },
    })
    const graded = new Set(grades.map((g) => g.assignmentId))
    const missing = assignments.filter((a) => !graded.has(a.id)).length
    const pct = (missing / assignments.length) * 100
    const score = pct === 0 ? 0 : pct <= 10 ? 5 : pct <= 25 ? 10 : pct <= 50 ? 18 : 25
    return { score, count: missing, assignmentCount: assignments.length }
  }

  async attendanceScore(classroomId: string, studentId: string): Promise<{ score: number; attendanceRate: number; records: number }> {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const records = await this.prisma.attendanceRecord.findMany({
      where: { classroomId, studentId, date: { gte: cutoff } },
    })
    if (records.length === 0) return { score: 0, attendanceRate: 100, records: 0 }
    const present = records.filter((r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE).length
    const rate = (present / records.length) * 100
    const score = rate >= 95 ? 0 : rate >= 90 ? 5 : rate >= 85 ? 10 : rate >= 75 ? 15 : 20
    return { score, attendanceRate: Math.round(rate * 10) / 10, records: records.length }
  }

  async recentPerformanceScore(classroomId: string, studentId: string): Promise<{ score: number; average: number | null; gradedCount: number }> {
    const assignments = await this.prisma.assignment.findMany({
      where: { classroomId, isPublished: true },
      orderBy: { assignedAt: 'desc' },
      take: 5,
    })
    if (assignments.length === 0) return { score: 0, average: null, gradedCount: 0 }
    const grades = await this.prisma.grade.findMany({
      where: { studentId, assignmentId: { in: assignments.map((a) => a.id) }, score: { not: null } },
      include: { assignment: true },
    })
    const avg = averagePercent(grades)
    if (avg === null) return { score: 8, average: null, gradedCount: 0 }
    const score = avg >= 80 ? 0 : avg >= 70 ? 5 : avg >= 60 ? 10 : 15
    return { score, average: Math.round(avg * 10) / 10, gradedCount: grades.length }
  }

  async aiPredictionScore(): Promise<number> {
    return 0
  }
}

function averagePercent(grades: { score: number | null; assignment: { maxScore: number } }[]): number | null {
  const valid = grades.filter((g) => g.score !== null)
  if (valid.length === 0) return null
  return valid.reduce((sum, g) => sum + ((g.score ?? 0) / Math.max(g.assignment.maxScore, 1)) * 100, 0) / valid.length
}

export function riskLevel(score: number): RiskLevel {
  if (score >= 70) return RiskLevel.CRITICAL
  if (score >= 50) return RiskLevel.HIGH
  if (score >= 30) return RiskLevel.MEDIUM
  return RiskLevel.LOW
}

export function riskLevelStep(level: RiskLevel): number {
  return [RiskLevel.LOW, RiskLevel.MEDIUM, RiskLevel.HIGH, RiskLevel.CRITICAL].indexOf(level)
}
