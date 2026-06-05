import {
  assertOperationalTables,
  readCheckpoint,
  writeCheckpoint,
} from "./checkpoint.js";
import type { LegacyClient } from "./legacy-client.js";
import { quarantineRow } from "./quarantine.js";
import { upsertWrite } from "./sql.js";
import type {
  LegacyRow,
  MigrationReport,
  MigrationTask,
  TargetClient,
  TaskReport,
} from "./types.js";

export interface MigrationOptions {
  dryRun: boolean;
  resume: boolean;
  batchSize: number;
  fromId?: { task: string; id: string };
}

export async function runMigration(
  legacy: LegacyClient,
  prisma: TargetClient,
  tasks: MigrationTask[],
  options: MigrationOptions,
): Promise<MigrationReport> {
  await assertOperationalTables(prisma);
  const startedAt = new Date();
  const completed = new Set<string>();
  const reports: TaskReport[] = [];

  for (const task of tasks) {
    await assertDependencies(prisma, task, completed);
    reports.push(await runTask(legacy, prisma, task, options));
    completed.add(task.key);
  }

  const finishedAt = new Date();
  return {
    dryRun: options.dryRun,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    tasks: reports,
    totals: {
      scanned: sum(reports, "scanned"),
      migrated: sum(reports, "migrated"),
      quarantined: sum(reports, "quarantined"),
      warnings: sum(reports, "warnings"),
    },
  };
}

async function runTask(
  legacy: LegacyClient,
  prisma: TargetClient,
  task: MigrationTask,
  options: MigrationOptions,
): Promise<TaskReport> {
  if (!(await legacy.tableExists(task.sourceTable))) {
    throw new Error(`Legacy source table is missing: ${task.sourceTable}`);
  }
  const checkpoint = options.resume
    ? await readCheckpoint(prisma, task.sourceTable)
    : null;
  let afterId =
    options.fromId?.task === task.key
      ? options.fromId.id
      : options.resume
        ? (checkpoint?.lastSuccessfulId ?? undefined)
        : undefined;
  const report: TaskReport = {
    task: task.key,
    sourceTable: task.sourceTable,
    targetTables: task.targetTables,
    scanned: 0,
    migrated: 0,
    quarantined: 0,
    warnings: 0,
    batches: 0,
    ...(afterId ? { lastSuccessfulId: afterId } : {}),
  };
  console.log(
    `[migration] ${task.key}: starting${afterId ? ` after ${afterId}` : ""}`,
  );

  for (;;) {
    const rows = await loadBatch(legacy, task, afterId, options.batchSize);
    if (rows.length === 0) break;
    report.batches += 1;
    if (options.dryRun) {
      for (const row of rows) inspectRow(task, row, report);
    } else {
      await prisma.$transaction(
        async (tx) => {
          for (const row of rows) {
            const sourceId = task.sourceId?.(row) ?? String(row.id);
            report.scanned += 1;
            await tx.$executeRawUnsafe("SAVEPOINT migration_row");
            try {
              const transformed = task.transform(row);
              recordWarnings(task, sourceId, transformed.warnings, report);
              if (transformed.quarantineReason) {
                await quarantineRow(
                  tx,
                  task.sourceTable,
                  sourceId,
                  transformed.quarantineReason,
                  row,
                );
                report.quarantined += 1;
              } else {
                for (const write of transformed.writes)
                  await upsertWrite(tx, write);
                if (transformed.writes.length > 0) report.migrated += 1;
              }
              await tx.$executeRawUnsafe("RELEASE SAVEPOINT migration_row");
            } catch (error) {
              await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT migration_row");
              await tx.$executeRawUnsafe("RELEASE SAVEPOINT migration_row");
              await quarantineRow(
                tx,
                task.sourceTable,
                sourceId,
                errorMessage(error),
                row,
              );
              report.quarantined += 1;
            }
          }
          const last = sourceId(task, rows.at(-1)!);
          await writeCheckpoint(tx, task.sourceTable, last, false);
        },
        { maxWait: 10_000, timeout: 120_000 },
      );
    }
    afterId = sourceId(task, rows.at(-1)!);
    report.lastSuccessfulId = afterId;
    console.log(
      `[migration] ${task.key}: batch=${report.batches} scanned=${report.scanned} migrated=${report.migrated} quarantined=${report.quarantined}`,
    );
  }

  if (!options.dryRun) {
    await prisma.$transaction(async (tx) => {
      await task.finalize?.(tx);
      await writeCheckpoint(
        tx,
        task.sourceTable,
        report.lastSuccessfulId ?? null,
        true,
      );
    });
  }
  console.log(
    `[migration] ${task.key}: complete scanned=${report.scanned} migrated=${report.migrated} quarantined=${report.quarantined} warnings=${report.warnings}`,
  );
  return report;
}

function inspectRow(
  task: MigrationTask,
  row: LegacyRow,
  report: TaskReport,
): void {
  const rowId = sourceId(task, row);
  report.scanned += 1;
  try {
    const transformed = task.transform(row);
    recordWarnings(task, rowId, transformed.warnings, report);
    if (transformed.quarantineReason) {
      report.quarantined += 1;
    } else if (transformed.writes.length > 0) {
      report.migrated += 1;
    }
  } catch (error) {
    report.quarantined += 1;
    console.warn(
      `[migration] ${task.key}:${rowId} would quarantine: ${errorMessage(error)}`,
    );
  }
}

function recordWarnings(
  task: MigrationTask,
  sourceId: string,
  warnings: string[] | undefined,
  report: TaskReport,
): void {
  for (const warning of warnings ?? []) {
    report.warnings += 1;
    console.warn(`[migration] ${task.key}:${sourceId} warning: ${warning}`);
  }
}

async function loadBatch(
  legacy: LegacyClient,
  task: MigrationTask,
  afterId: string | undefined,
  batchSize: number,
): Promise<LegacyRow[]> {
  return task.loadBatch
    ? task.loadBatch(legacy, afterId, batchSize)
    : legacy.fetchTableBatch(
        task.sourceTable,
        task.orderColumn,
        afterId,
        batchSize,
        task.whereSql,
      );
}

async function assertDependencies(
  prisma: TargetClient,
  task: MigrationTask,
  completedThisRun: Set<string>,
): Promise<void> {
  for (const parent of task.dependsOn) {
    if (completedThisRun.has(parent)) continue;
    const checkpoint = await readCheckpoint(prisma, sourceTableForTask(parent));
    if (!checkpoint?.completedAt) {
      throw new Error(
        `Refusing to run ${task.key}: dependency ${parent} has not completed. Run migrate all or migrate ${parent} first.`,
      );
    }
  }
}

function sourceTableForTask(task: string): string {
  return task.replace(/-/g, "_");
}

function sourceId(task: MigrationTask, row: LegacyRow): string {
  return task.sourceId?.(row) ?? String(row.id);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sum(
  reports: TaskReport[],
  key: "scanned" | "migrated" | "quarantined" | "warnings",
) {
  return reports.reduce((total, report) => total + report[key], 0);
}
