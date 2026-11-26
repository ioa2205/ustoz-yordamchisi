#!/usr/bin/env node
// Lighthouse smoke for public routes or a signed-in Chrome session.
//
//   node e2e/performance/lighthouse.mjs
//   BASE_URL=http://localhost:3000 PERF_MIN=0.5 A11Y_MIN=0.9 node e2e/performance/lighthouse.mjs
//   LH_PORT=9222 LH_RUNS=5 ROUTES=/app,/app/library PERF_MIN=0.85 A11Y_MIN=0.95 CLS_MAX=0.1 pnpm --filter e2e perf:lighthouse
//
// LH_PORT reuses a Chrome session already signed in on BASE_URL. The default
// run starts a fresh headless browser. LH_RUNS audits each route that many
// times and gates on the median run (by performance score), as Lighthouse
// recommends for a noisy machine.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const run = promisify(execFile)

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000'
const PERF_MIN = Number(process.env.PERF_MIN ?? 0.5)
const A11Y_MIN = Number(process.env.A11Y_MIN ?? 0.9)
const CLS_MAX = Number(process.env.CLS_MAX ?? Infinity)
const LH_PORT = process.env.LH_PORT
const ROUTES = (process.env.ROUTES ?? '/,/login').split(',')
const LH_RUNS = Math.max(1, Number(process.env.LH_RUNS ?? 1))
const isWindows = process.platform === 'win32'
const npx = isWindows ? process.execPath : 'npx'
const npxArgs = isWindows ? [join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')] : []

async function audit(url, outPath) {
  await run(
    npx,
    [
      ...npxArgs,
      '--yes',
      'lighthouse',
      url,
      '--quiet',
      '--output=json',
      `--output-path=${outPath}`,
      '--only-categories=performance,accessibility',
      ...(LH_PORT
        ? [`--port=${LH_PORT}`]
        : ['--chrome-flags=--headless=new --no-sandbox']),
    ],
    { timeout: 180_000 },
  )
  const report = JSON.parse(await readFile(outPath, 'utf8'))
  const requested = new URL(url)
  const final = new URL(report.finalDisplayedUrl ?? report.finalUrl)
  if (requested.origin !== final.origin || requested.pathname !== final.pathname) {
    throw new Error(`Lighthouse opened ${final.pathname} while auditing ${requested.pathname}`)
  }
  return {
    performance: report.categories.performance?.score ?? 0,
    accessibility: report.categories.accessibility?.score ?? 0,
    cls: report.audits['cumulative-layout-shift']?.numericValue ?? Infinity,
  }
}

async function main() {
  const dir = await mkdtemp(join(tmpdir(), 'lh-'))
  let failed = false
  for (const route of ROUTES) {
    const url = `${BASE_URL}${route}`
    const runs = []
    for (let i = 0; i < LH_RUNS; i++) {
      const out = join(dir, `${route.replace(/\W+/g, '_') || 'root'}-${i}.json`)
      runs.push(await audit(url, out))
    }
    runs.sort((a, b) => a.performance - b.performance)
    const { performance, accessibility, cls } = runs[Math.floor(runs.length / 2)]
    if (runs.length > 1) {
      console.log(`${url}  runs: ${runs.map((r) => r.performance.toFixed(2)).join(' ')}`)
    }
    const perfOk = performance >= PERF_MIN
    const a11yOk = accessibility >= A11Y_MIN
    const clsOk = cls < CLS_MAX
    if (!perfOk || !a11yOk || !clsOk) failed = true
    console.log(
      `${url}  perf=${performance.toFixed(2)} (min ${PERF_MIN}) ${perfOk ? '✅' : '❌'}  ` +
        `a11y=${accessibility.toFixed(2)} (min ${A11Y_MIN}) ${a11yOk ? '✅' : '❌'}  ` +
        `cls=${cls.toFixed(3)} ${clsOk ? '✅' : '❌'}`,
    )
  }
  if (failed) process.exit(1)
}

main().catch((err) => {
  if (!LH_PORT && (err?.code === 'ENOENT' || /ChromePathNotSetError/.test(err?.stderr ?? ''))) {
    console.warn('Lighthouse/Chrome unavailable — skipping. Install: npx lighthouse --help')
    process.exit(0)
  }
  console.error(err)
  process.exit(1)
})
