#!/usr/bin/env node
// Coverage gate for CI (free-tier, no external service).
//
// Reads each workspace's istanbul `coverage-summary.json`, compares the line %
// against an optional baseline captured from `main`, and:
//   - fails (exit 1) if any workspace's line coverage dropped > MAX_DROP vs its
//     baseline (Phase 19: "fail on coverage drop > 2 % between PRs"), and
//   - writes a markdown table to $GITHUB_STEP_SUMMARY and ./coverage-comment.md
//     for the PR-comment step.
//
// Absolute floors (backend 75/65, frontend 65) are enforced separately by
// vitest's own `coverage.thresholds`, so `test:coverage` already fails below
// them — this script only adds the relative drop gate + reporting.
//
// Usage: node scripts/coverage-gate.mjs
//   env BASELINE_DIR  optional dir holding <name>.json baselines from main

import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_DROP = 2 // percentage points

/** Workspaces to gate: name → current summary path. */
const WORKSPACES = [
  { name: 'backend', summary: 'backend/coverage/coverage-summary.json' },
  { name: 'frontend', summary: 'frontend/coverage/coverage-summary.json' },
]

const baselineDir = process.env.BASELINE_DIR ?? ''

function readPct(path) {
  if (!existsSync(path)) return null
  try {
    const json = JSON.parse(readFileSync(path, 'utf8'))
    const t = json.total ?? {}
    return {
      lines: t.lines?.pct ?? 0,
      branches: t.branches?.pct ?? 0,
      functions: t.functions?.pct ?? 0,
      statements: t.statements?.pct ?? 0,
    }
  } catch (err) {
    console.error(`Could not parse ${path}: ${err.message}`)
    return null
  }
}

const rows = []
let failed = false

for (const ws of WORKSPACES) {
  const current = readPct(ws.summary)
  if (!current) {
    rows.push(`| ${ws.name} | ⚠️ no report | — | — |`)
    continue
  }
  const baseline = baselineDir ? readPct(join(baselineDir, `${ws.name}.json`)) : null
  const delta = baseline ? +(current.lines - baseline.lines).toFixed(2) : null
  const dropped = delta !== null && delta < -MAX_DROP
  if (dropped) failed = true

  const deltaStr =
    delta === null ? 'n/a (no baseline)' : `${delta >= 0 ? '+' : ''}${delta} pp ${dropped ? '❌' : '✅'}`
  rows.push(
    `| ${ws.name} | ${current.lines}% | ${current.branches}% | ${deltaStr} |`,
  )
}

const table = [
  '## Coverage report',
  '',
  '| Workspace | Lines | Branches | Δ lines vs main |',
  '| --- | --- | --- | --- |',
  ...rows,
  '',
  failed ? `> ❌ A workspace dropped more than ${MAX_DROP} pp of line coverage.` : '',
].join('\n')

writeFileSync('coverage-comment.md', table)
if (process.env.GITHUB_STEP_SUMMARY) {
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, table, { flag: 'a' })
}
console.log(table)

if (failed) {
  console.error('Coverage gate failed: line coverage drop exceeded threshold.')
  process.exit(1)
}
