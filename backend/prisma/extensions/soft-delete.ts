/**
 * Soft-delete Prisma client extension.
 *
 * Injects `where: { deletedAt: null }` into find / count / aggregate operations
 * for models in SOFT_DELETED_MODELS, and rewrites `delete` / `deleteMany` to
 * an `update` that sets `deletedAt = now()`.
 *
 * Escape hatch for admin views: import `prisma` from `../client-raw` (a raw
 * PrismaClient without this extension) to see soft-deleted rows.
 */

import { Prisma, PrismaClient } from '@prisma/client'

export const SOFT_DELETED_MODELS = [
  'User',
  'Classroom',
  'Student',
  'LessonPlan',
  'Resource',
  'Presentation',
  'Quiz',
] as const

type SoftDeletedModel = (typeof SOFT_DELETED_MODELS)[number]

const SOFT_DELETED_SET = new Set<string>(SOFT_DELETED_MODELS)

function isSoftDeletedModel(model: string | undefined): model is SoftDeletedModel {
  return typeof model === 'string' && SOFT_DELETED_SET.has(model)
}

function withDeletedAtFilter(args: Record<string, unknown> | undefined): Record<string, unknown> {
  const next = { ...(args ?? {}) }
  const existingWhere = (next.where as Record<string, unknown> | undefined) ?? {}
  if ('deletedAt' in existingWhere) return next
  next.where = { ...existingWhere, deletedAt: null }
  return next
}

export function withSoftDelete<T extends PrismaClient>(client: T) {
  return client.$extends({
    name: 'soft-delete',
    query: {
      $allModels: {
        async findFirst({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async findFirstOrThrow({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async findMany({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async findUnique({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async findUniqueOrThrow({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async count({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async aggregate({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async groupBy({ model, args, query }) {
          if (isSoftDeletedModel(model)) return query(withDeletedAtFilter(args))
          return query(args)
        },
        async delete({ model, args, query }) {
          if (!isSoftDeletedModel(model)) return query(args)
          // Soft-delete: rewrite to update
          const ext = client as unknown as Record<
            string,
            { update: (a: unknown) => unknown }
          >
          const lowered = model.charAt(0).toLowerCase() + model.slice(1)
          const handle = ext[lowered]
          if (!handle) return query(args)
          return handle.update({
            where: (args as { where: unknown }).where,
            data: { deletedAt: new Date() },
          }) as unknown as ReturnType<typeof query>
        },
        async deleteMany({ model, args, query }) {
          if (!isSoftDeletedModel(model)) return query(args)
          const ext = client as unknown as Record<
            string,
            { updateMany: (a: unknown) => unknown }
          >
          const lowered = model.charAt(0).toLowerCase() + model.slice(1)
          const handle = ext[lowered]
          if (!handle) return query(args)
          return handle.updateMany({
            where: { ...(args as { where?: unknown }).where ?? {}, deletedAt: null },
            data: { deletedAt: new Date() },
          }) as unknown as ReturnType<typeof query>
        },
      },
    },
  })
}

export type SoftDeletedPrismaClient = ReturnType<typeof withSoftDelete>

/** Re-export for ergonomics. */
export { Prisma }
