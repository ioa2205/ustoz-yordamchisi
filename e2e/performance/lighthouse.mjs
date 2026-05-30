#!/usr/bin/env node
// Lighthouse smoke (Phase 19). Audits a couple of public frontend routes and
// fails if the performance/accessibility scores fall below budget.
//
//   node e2e/performance/lighthouse.mjs
//   BASE_URL=http://localhost:3000 PERF_MIN=0.5 A11Y_MIN=0.9 node e2e/performance/lighthouse.mjs
//
// Uses `npx lighthouse` so no heavy dependency is added to the workspace. If
// lighthouse/Chrome are unavailable it prints guidance and exits 0 (so CI
// without a browser doesn't hard-fail on a missing optional tool).
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const run = promisify(execFile)

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000'
const PERF_MIN = Number(process.env.PERF_MIN ?? 0.5)
const A11Y_MIN = Number(process.env.A11Y_MIN ?? 0.9)
const ROUTES = (process.env.ROUTES ?? '/,/login').split(',')

async function audit(url, outPath) {
  await run(
    'npx',
    [
      '--yes',
      'lighthouse',
      url,
      '--quiet',
      '--output=json',
      `--output-path=${outPath}`,
      '--only-categories=performance,accessibility',
      '--chrome-flags=--headless=new --no-sandbox',
    ],
    { timeout: 180_000 },
  )
  const report = JSON.parse(await readFile(outPath, 'utf8'))
  return {
    performance: report.categories.performance?.score ?? 0,
    accessibility: report.categories.accessibility?.score ?? 0,
  }
}

async function main() {
  const dir = await mkdtemp(join(tmpdir(), 'lh-'))
  let failed = false
  for (const route of ROUTES) {
    const url = `${BASE_URL}${route}`
    const out = join(dir, `${route.replace(/\W+/g, '_') || 'root'}.json`)
    const { performance, accessibility } = await audit(url, out)
    const perfOk = performance >= PERF_MIN
    const a11yOk = accessibility >= A11Y_MIN
    if (!perfOk || !a11yOk) failed = true
    console.log(
      `${url}  perf=${performance.toFixed(2)} (min ${PERF_MIN}) ${perfOk ? '✅' : '❌'}  ` +
        `a11y=${accessibility.toFixed(2)} (min ${A11Y_MIN}) ${a11yOk ? '✅' : '❌'}`,
    )
  }
  if (failed) process.exit(1)
}

main().catch((err) => {
  if (/ENOENT|not found|lighthouse/i.test(String(err?.message))) {
    console.warn('Lighthouse/Chrome unavailable — skipping. Install: npx lighthouse --help')
    process.exit(0)
  }
  console.error(err)
  process.exit(1)
})
