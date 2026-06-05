import { createHash } from "node:crypto";
import { spawn } from "node:child_process";

const dryRun = process.argv.slice(2).includes("--dry-run");
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const expectedRelease = required("CUTOVER_EXPECT_RELEASE");
const publicApiUrl = normalizeUrl(
  process.env.CUTOVER_PUBLIC_API_URL ??
    "https://api.ustoz-yordamchisi.uz/api/v1",
);
let dnsFlipStarted = false;
let newWritesEnabled = false;

try {
  if (!dryRun) verifyEncryptionKeyConfirmation();
  await runExternal("CUTOVER_ENABLE_LEGACY_READ_ONLY_CMD", dryRun);
  await runExternal("CUTOVER_SNAPSHOT_LEGACY_CMD", dryRun);
  await run(pnpm, [
    "tsx",
    "scripts/data-migration/src/index.ts",
    "migrate",
    "all",
    "--resume",
    ...(dryRun ? ["--dry-run"] : []),
    "--report",
    "scripts/data-migration/cutover-migration-report.json",
  ]);
  await run(pnpm, [
    "tsx",
    "scripts/data-migration/reconcile.ts",
    ...(dryRun ? ["--dry-run"] : []),
    "--report",
    "scripts/data-migration/cutover-reconciliation-report.json",
  ]);
  await probeReady(requiredUrl("CUTOVER_AI_READY_URL"), dryRun);
  await runExternal("CUTOVER_ENABLE_NEW_WRITES_CMD", dryRun);
  newWritesEnabled = !dryRun;
  await runSmoke(requiredUrl("CUTOVER_NEW_API_URL"), true, dryRun);
  dnsFlipStarted = !dryRun;
  await runExternal("CUTOVER_FLIP_DNS_CMD", dryRun);
  await runExternal("CUTOVER_VERIFY_DNS_CMD", dryRun);
  await retryPublicSmoke(publicApiUrl, dryRun);
} catch (err) {
  if (newWritesEnabled) {
    try {
      await runExternal("CUTOVER_DISABLE_NEW_WRITES_CMD", false);
    } catch (disableErr) {
      console.error(
        `[cutover] failed to disable new-system writes: ${
          disableErr instanceof Error ? disableErr.message : String(disableErr)
        }`,
      );
    }
  }
  console.error(
    dnsFlipStarted
      ? "[cutover] failed during or after the DNS flip: start docs/rollback.md immediately"
      : "[cutover] failed before the DNS flip: keep legacy read-only while the incident commander decides whether to resume or roll back",
  );
  throw err;
}

console.log(
  dryRun
    ? "[cutover] dry-run complete: external mutations and smoke login were skipped"
    : "[cutover] complete: keep the legacy system read-only for the seven-day safety window",
);

async function runExternal(name: string, skip: boolean): Promise<void> {
  const spec = commandSpec(name);
  if (skip) {
    console.log(`[cutover] would run ${name}: ${JSON.stringify(spec)}`);
    return;
  }
  await run(spec[0]!, spec.slice(1));
}

async function probeReady(url: string, skip: boolean): Promise<void> {
  if (skip) {
    console.log(`[cutover] would probe readiness: ${url}`);
    return;
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
  if (!response.ok) {
    throw new Error(
      `readiness probe failed for ${url}: HTTP ${response.status}`,
    );
  }
  console.log(`[cutover] readiness passed: ${url}`);
}

async function runSmoke(
  apiUrl: string,
  generateLesson: boolean,
  skip: boolean,
): Promise<void> {
  if (skip) {
    console.log(
      `[cutover] would run smoke API against ${apiUrl} (generate lesson: ${generateLesson})`,
    );
    return;
  }
  await run(process.execPath, ["scripts/smoke-api.mjs"], {
    ...process.env,
    SMOKE_API_URL: apiUrl,
    SMOKE_GENERATE_LESSON: generateLesson ? "true" : "false",
    SMOKE_EXPECT_RELEASE: expectedRelease,
  });
}

async function retryPublicSmoke(url: string, skip: boolean): Promise<void> {
  if (skip) {
    console.log(`[cutover] would verify the public API path: ${url}`);
    return;
  }
  const timeoutSeconds = positiveNumber(
    "CUTOVER_PUBLIC_SMOKE_TIMEOUT_SECONDS",
    process.env.CUTOVER_PUBLIC_SMOKE_TIMEOUT_SECONDS ?? "300",
  );
  const deadline = Date.now() + timeoutSeconds * 1_000;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      await runSmoke(url, false, false);
      return;
    } catch (err) {
      lastError = err;
      console.warn(
        "[cutover] public smoke has not converged yet; retrying in 15s",
      );
      await sleep(15_000);
    }
  }
  throw new Error(
    `public smoke did not pass within ${timeoutSeconds}s: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}

function commandSpec(name: string): string[] {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is required as a JSON command array`);
  const parsed = JSON.parse(raw) as unknown;
  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    parsed.some((part) => typeof part !== "string")
  ) {
    throw new Error(`${name} must be a non-empty JSON string array`);
  }
  return parsed;
}

function verifyEncryptionKeyConfirmation(): void {
  const tokenKey = process.env.TOKEN_ENCRYPTION_KEY;
  const confirmedHash = process.env.CUTOVER_CONFIRMED_TOKEN_KEY_SHA256;
  if (!tokenKey || !confirmedHash) {
    throw new Error(
      "TOKEN_ENCRYPTION_KEY and CUTOVER_CONFIRMED_TOKEN_KEY_SHA256 are required",
    );
  }
  const actualHash = createHash("sha256").update(tokenKey).digest("hex");
  if (actualHash !== confirmedHash) {
    throw new Error(
      "CUTOVER_CONFIRMED_TOKEN_KEY_SHA256 does not match TOKEN_ENCRYPTION_KEY",
    );
  }
}

function requiredUrl(name: string): string {
  return normalizeUrl(required(name));
}

function normalizeUrl(value: string): string {
  new URL(value);
  return value.replace(/\/$/, "");
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function positiveNumber(name: string, raw: string): number {
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive number`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function run(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  console.log(`[cutover] running: ${command} ${args.join(" ")}`);
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: "inherit",
      shell: false,
      env,
    });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else
        reject(new Error(`${command} exited with code ${code ?? "unknown"}`));
    });
  });
}
