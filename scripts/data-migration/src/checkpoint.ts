import type { TargetClient, TargetTransaction } from "./types.js";

export interface Checkpoint {
  sourceTable: string;
  lastSuccessfulId: string | null;
  completedAt: Date | null;
}

export async function assertOperationalTables(
  prisma: TargetClient,
): Promise<void> {
  const rows = await prisma.$queryRawUnsafe<
    Array<{ quarantine: string | null; state: string | null }>
  >(
    `SELECT to_regclass('"MigrationQuarantine"')::text AS quarantine, to_regclass('migration_state')::text AS state`,
  );
  if (!rows[0]?.quarantine || !rows[0]?.state) {
    throw new Error(
      "Migration operational tables are missing. Deploy Prisma migration 20260601000001_add_migration_quarantine first.",
    );
  }
}

export async function readCheckpoint(
  prisma: TargetClient,
  sourceTable: string,
): Promise<Checkpoint | null> {
  const rows = await prisma.$queryRawUnsafe<
    Array<{
      source_table: string;
      last_successful_id: string | null;
      completed_at: Date | null;
    }>
  >(
    `SELECT source_table, last_successful_id, completed_at FROM migration_state WHERE source_table = $1`,
    sourceTable,
  );
  const row = rows[0];
  return row
    ? {
        sourceTable: row.source_table,
        lastSuccessfulId: row.last_successful_id,
        completedAt: row.completed_at,
      }
    : null;
}

export async function writeCheckpoint(
  tx: TargetTransaction,
  sourceTable: string,
  lastSuccessfulId: string | null,
  completed: boolean,
): Promise<void> {
  await tx.$executeRawUnsafe(
    `INSERT INTO migration_state (source_table, last_successful_id, completed_at, updated_at)
     VALUES ($1, $2, CASE WHEN $3 THEN NOW() ELSE NULL END, NOW())
     ON CONFLICT (source_table) DO UPDATE SET
       last_successful_id = EXCLUDED.last_successful_id,
       completed_at = EXCLUDED.completed_at,
       updated_at = NOW()`,
    sourceTable,
    lastSuccessfulId,
    completed,
  );
}
