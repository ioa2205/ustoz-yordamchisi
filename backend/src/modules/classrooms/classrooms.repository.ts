import { Injectable } from '@nestjs/common'
import { Role, type Classroom, type Enrollment, type Prisma, type Student } from '@prisma/client'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { PrismaService } from '../../prisma/prisma.service.js'

export type PrismaTx = Omit<
  PrismaService,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

const ADMIN_ROLES: Role[] = [Role.ADMIN, Role.SUPERADMIN, Role.OPS, Role.SUPPORT]

@Injectable()
export class ClassroomsRepository {
  constructor(public readonly prisma: PrismaService) {}

  canBypassOwnership(user: AuthUser): boolean {
    return ADMIN_ROLES.includes(user.role)
  }

  async requireClassroom(user: AuthUser, classroomId: string): Promise<Classroom> {
    const classroom = await this.prisma.classroom.findFirst({
      where: { id: classroomId, deletedAt: null },
    })
    if (!classroom) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Classroom not found',
      })
    }
    if (!this.canBypassOwnership(user) && classroom.teacherId !== user.userId) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Forbidden',
      })
    }
    return classroom
  }

  async assertClassroomOwnership(user: AuthUser, classroomId: string): Promise<Classroom> {
    return this.requireClassroom(user, classroomId)
  }

  async requireStudent(user: AuthUser, studentId: string): Promise<Student> {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
    })
    if (!student) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Student not found',
      })
    }
    if (!this.canBypassOwnership(user) && student.createdById !== user.userId) {
      throw new BusinessException({
        status: 403,
        code: ErrorCodes.FORBIDDEN,
        message: 'Forbidden',
      })
    }
    return student
  }

  async requireEnrollment(
    user: AuthUser,
    classroomId: string,
    studentId: string,
    tx: PrismaTx | PrismaService = this.prisma,
  ): Promise<Enrollment> {
    await this.requireClassroom(user, classroomId)
    const enrollment = await tx.enrollment.findFirst({
      where: { classroomId, studentId, status: 'ACTIVE' },
    })
    if (!enrollment) {
      throw new BusinessException({
        status: 404,
        code: ErrorCodes.NOT_FOUND,
        message: 'Student is not enrolled in this classroom',
      })
    }
    return enrollment
  }

  async requireStudentInClassroom(
    user: AuthUser,
    classroomId: string,
    studentId: string,
    tx: PrismaTx | PrismaService = this.prisma,
  ): Promise<Student> {
    await this.requireStudent(user, studentId)
    await this.requireEnrollment(user, classroomId, studentId, tx)
    return tx.student.findUniqueOrThrow({ where: { id: studentId } })
  }

  pageInfo<T extends { id: string }>(rows: T[], limit: number): { data: T[]; pageInfo: { nextCursor: string | null } } {
    const data = rows.slice(0, limit)
    return {
      data,
      pageInfo: { nextCursor: rows.length > limit ? data.at(-1)?.id ?? null : null },
    }
  }
}

export function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`)
}

export function nullableDate(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null
}
