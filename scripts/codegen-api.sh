#!/usr/bin/env bash
# Wrapper invoked by `pnpm codegen:api`. The TS file does the actual work;
# this shim exists so the same command runs identically on macOS/Linux CI
# without needing PowerShell.
set -euo pipefail

cd "$(dirname "$0")/.."

exec pnpm -w exec tsx scripts/codegen-api.ts
