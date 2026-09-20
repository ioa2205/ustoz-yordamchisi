import { Injectable } from '@nestjs/common'
import { type Classroom, type Enrollment, type Prisma, type Student } from '@prisma/client'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { resolveTenantScope } from '../../prisma/resolve-tenant-scope.js'

export type PrismaTx = Omit<
  PrismaService,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

@Injectable()
export class ClassroomsRepository {
  constructor(public readonly prisma: PrismaService) {}

  /**
   * Whether `user` may read rows they do not personally own.
   *
   * Phase 3 replaces the old `canBypassOwnership` role list with the scope
   * model: nobody "bypasses" a check any more. A user reads across owners
   * because their request resolved to a wider *scope* (region or ministry),
   * and that scope is still enforced by an RLS policy and recorded by
   * `TenantScopeInterceptor`.
   *
   * This is deliberately NOT the same question as tenant isolation. RLS
   * filters by `schoolId` only — it does not know which teacher owns a row.
   * Inside one school, Teacher A must still not read Teacher B's classroom,
   * so the ownership checks below stay exactly where they were.
   */
  canReadAcrossOwners(user: AuthUser): boolean {
    return resolveTenantScope(user).scope !== 'school'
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
    if (!this.canReadAcrossOwners(user) && classroom.teacherId !== user.userId) {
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
    if (!this.canReadAcrossOwners(user) && student.createdById !== user.userId) {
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
