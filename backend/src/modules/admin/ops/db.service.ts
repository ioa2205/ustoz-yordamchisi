import { Injectable, Logger } from '@nestjs/common'
import { PrismaService } from '../../../prisma/prisma.service.js'
import type { DbConnectionSummary, SlowQuery } from './ops.types.js'

/** Read-only Postgres health inspection. */
@Injectable()
export class DbService {
  private readonly logger = new Logger(DbService.name)

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Top queries by mean execution time from `pg_stat_statements`. The extension
   * is enabled in Supabase (Phase 22) — until then this returns `available:false`.
   */
  async slowQueries(limit: number): Promise<{ available: boolean; queries: SlowQuery[] }> {
    try {
      const rows = await this.prisma.$queryRaw<
        Array<{ query: string; calls: bigint; mean_exec_time: number; total_exec_time: number }>
      >`
        SELECT query, calls, mean_exec_time, total_exec_time
        FROM pg_stat_statements
        ORDER BY mean_exec_time DESC
        LIMIT ${limit}
      `
      return {
        available: true,
        queries: rows.map((r) => ({
          query: r.query,
          calls: Number(r.calls),
          meanExecMs: Number(r.mean_exec_time),
          totalExecMs: Number(r.total_exec_time),
        })),
      }
    } catch (err) {
      this.logger.warn(
        { err: err instanceof Error ? err.message : String(err) },
        'pg_stat_statements unavailable',
      )
      return { available: false, queries: [] }
    }
  }

  async connections(): Promise<DbConnectionSummary> {
    const rows = await this.prisma.$queryRaw<Array<{ state: string | null; count: bigint }>>`
      SELECT state, count(*)::bigint AS count FROM pg_stat_activity GROUP BY state
    `
    const byState: Record<string, number> = {}
    let total = 0
    for (const row of rows) {
      const count = Number(row.count)
      byState[row.state ?? 'unknown'] = count
      total += count
    }
    return { total, byState }
  }
}
