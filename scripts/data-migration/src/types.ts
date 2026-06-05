import type { Prisma, PrismaClient } from "@prisma/client";
import type { LegacyClient } from "./legacy-client.js";

export type LegacyRow = Record<string, unknown>;
export type TargetClient = PrismaClient;
export type TargetTransaction = Prisma.TransactionClient;

export interface JsonValue {
  kind: "json";
  value: unknown;
}

export interface TextArrayValue {
  kind: "text-array";
  value: string[];
}

export type WriteValue = unknown | JsonValue | TextArrayValue;

export interface TargetWrite {
  table: string;
  data: Record<string, WriteValue>;
  conflictColumns?: string[];
  updateColumns?: string[];
}

export interface TransformResult {
  writes: TargetWrite[];
  quarantineReason?: string;
  warnings?: string[];
}

export interface MigrationTask {
  key: string;
  sourceTable: string;
  targetTables: string[];
  dependsOn: string[];
  groups: string[];
  orderColumn?: string;
  whereSql?: string;
  sourceId?: (row: LegacyRow) => string;
  loadBatch?: (
    legacy: LegacyClient,
    afterId: string | undefined,
    limit: number,
  ) => Promise<LegacyRow[]>;
  finalize?: (tx: TargetTransaction) => Promise<void>;
  transform: (row: LegacyRow) => TransformResult;
}

export interface TaskReport {
  task: string;
  sourceTable: string;
  targetTables: string[];
  scanned: number;
  migrated: number;
  quarantined: number;
  warnings: number;
  batches: number;
  lastSuccessfulId?: string;
}

export interface MigrationReport {
  dryRun: boolean;
  startedAt: string;
  finishedAt: string;
  tasks: TaskReport[];
  totals: {
    scanned: number;
    migrated: number;
    quarantined: number;
    warnings: number;
  };
}
