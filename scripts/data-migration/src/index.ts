import { writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { selectTasks } from "./dag.js";
import { runMigration } from "./engine.js";
import { LegacyClient } from "./legacy-client.js";
import { migrationTasks } from "./transforms/index.js";

interface CliOptions {
  selector: string;
  dryRun: boolean;
  resume: boolean;
  batchSize: number;
  fromId?: { task: string; id: string };
  reportPath?: string;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const legacy = new LegacyClient();
  const prisma = new PrismaClient();
  try {
    const tasks = selectTasks(migrationTasks, options.selector);
    const report = await runMigration(legacy, prisma, tasks, options);
    const json = `${JSON.stringify(report, null, 2)}\n`;
    if (options.reportPath) await writeFile(options.reportPath, json, "utf8");
    process.stdout.write(json);
    if (report.totals.quarantined > 0) process.exitCode = 2;
  } finally {
    await Promise.all([legacy.close(), prisma.$disconnect()]);
  }
}

export function parseArgs(args: string[]): CliOptions {
  if (args[0] !== "migrate" || !args[1]) {
    throw new Error(
      "Usage: tsx scripts/data-migration/src/index.ts migrate <all|users|classrooms|task> [--dry-run] [--resume] [--batch-size 500] [--from-id task=id] [--report report.json]",
    );
  }
  const options: CliOptions = {
    selector: args[1],
    dryRun: false,
    resume: false,
    batchSize: 500,
  };
  for (let index = 2; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--resume") options.resume = true;
    else if (arg === "--batch-size")
      options.batchSize = positiveInteger(args[++index], arg);
    else if (arg === "--report")
      options.reportPath = requiredValue(args[++index], arg);
    else if (arg === "--from-id") {
      const raw = requiredValue(args[++index], arg);
      const separator = raw.indexOf("=");
      if (separator <= 0 || separator === raw.length - 1) {
        throw new Error(
          "--from-id must use task=id form, for example --from-id grades=abc123",
        );
      }
      options.fromId = {
        task: raw.slice(0, separator),
        id: raw.slice(separator + 1),
      };
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function positiveInteger(value: string | undefined, flag: string): number {
  const parsed = Number(requiredValue(value, flag));
  if (!Number.isSafeInteger(parsed) || parsed <= 0)
    throw new Error(`${flag} must be a positive integer`);
  return parsed;
}

function requiredValue(value: string | undefined, flag: string): string {
  if (!value) throw new Error(`${flag} requires a value`);
  return value;
}

await main();
