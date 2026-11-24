import { Injectable } from '@nestjs/common'
import type { AttendanceHistoryQuery, UpsertAttendanceInput } from '@app/zod-schemas/academic'
import type { AuthUser } from '../../common/types/auth.types.js'
import { ClassroomsRepository, dateOnly } from '../classrooms/classrooms.repository.js'

@Injectable()
export class AttendanceService {
  constructor(private readonly classrooms: ClassroomsRepository) {}

  async roster(user: AuthUser, classroomId: string, date: string) {
    await this.classrooms.requireClassroom(user, classroomId)
    const [students, records] = await Promise.all([
      this.classrooms.prisma.student.findMany({
        where: { enrollments: { some: { classroomId, status: 'ACTIVE' } }, deletedAt: null },
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      }),
      this.classrooms.prisma.attendanceRecord.findMany({ where: { classroomId, date: dateOnly(date) } }),
    ])
    const byStudent = new Map(records.map((r) => [r.studentId, r]))
    return {
      classroomId,
      date,
      roster: students.map((s) => {
        const record = byStudent.get(s.id)
        return {
          studentId: s.id,
          fullName: s.fullName,
          status: record?.status ?? null,
          note: record?.note ?? null,
          recordId: record?.id ?? null,
        }
      }),
    }
  }

  async upsert(user: AuthUser, classroomId: string, input: UpsertAttendanceInput) {
    await this.classrooms.requireClassroom(user, classroomId)
    const date = dateOnly(input.date)
    const rows = await this.classrooms.prisma.$transaction(async (tx) => {
      const out = []
      for (const entry of input.entries) {
        out.push(
          await tx.attendanceRecord.upsert({
            where: { classroomId_studentId_date: { classroomId, studentId: entry.studentId, date } },
            create: { classroomId, studentId: entry.studentId, date, status: entry.status, note: entry.note ?? null },
            update: { status: entry.status, note: entry.note ?? null },
          }),
        )
      }
      return out
    })
    return { date: input.date, entries: rows.map(serializeAttendance) }
  }

  async history(user: AuthUser, studentId: string, q: AttendanceHistoryQuery) {
    await this.classrooms.requireStudent(user, studentId)
    const rows = await this.classrooms.prisma.attendanceRecord.findMany({
      where: {
        studentId,
        ...(q.since || q.until ? { date: { ...(q.since ? { gte: new Date(q.since) } : {}), ...(q.until ? { lte: new Date(q.until) } : {}) } } : {}),
      },
      orderBy: { date: 'desc' },
    })
    return rows.map(serializeAttendance)
  }
}

function serializeAttendance(r: { id: string; classroomId: string; studentId: string; date: Date; status: unknown; note: string | null; createdAt: Date; updatedAt: Date }) {
  return {
    id: r.id,
    classroomId: r.classroomId,
    studentId: r.studentId,
    date: r.date.toISOString().slice(0, 10),
    status: r.status,
    note: r.note,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }
}
