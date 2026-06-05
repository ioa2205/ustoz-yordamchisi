import { spawn } from "node:child_process";

const name = process.argv[2];
if (!name) {
  console.error("Usage: pnpm cutover:hook <ENV_VAR_NAME>");
  process.exit(2);
}

const raw = process.env[name];
if (!raw) throw new Error(`${name} is required as a JSON command array`);

const parsed = JSON.parse(raw);
if (
  !Array.isArray(parsed) ||
  parsed.length === 0 ||
  parsed.some((part) => typeof part !== "string")
) {
  throw new Error(`${name} must be a non-empty JSON string array`);
}

console.log(`[cutover] running ${name}: ${parsed.join(" ")}`);
const child = spawn(parsed[0], parsed.slice(1), {
  stdio: "inherit",
  shell: false,
  env: process.env,
});

child.once("error", (err) => {
  throw err;
});
child.once("exit", (code) => {
  if (code !== 0) process.exitCode = code ?? 1;
});
