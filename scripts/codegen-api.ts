/**
 * Generate the OpenAPI document from the NestJS backend, then emit a typed
 * client schema for the frontend.
 *
 * Output:
 *   packages/types/src/api/openapi.json   — raw OpenAPI 3 document
 *   packages/types/src/api/schema.ts      — openapi-typescript output
 *
 * Run:
 *   pnpm codegen:api
 *
 * CI uses `pnpm codegen:api && git diff --exit-code packages/types/src/api/`
 * to detect drift between the backend's OpenAPI surface and the committed
 * types — any uncommitted regen fails the build.
 *
 * The script bootstraps the AppModule without listening on a port. It needs
 * the same env the backend needs at boot (DB url, Redis url, etc.) because
 * NestJS resolves the DI graph eagerly. CI primes these from secrets.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..')
const apiDir = resolve(repoRoot, 'packages/types/src/api')
const openapiJsonPath = resolve(apiDir, 'openapi.json')
const schemaTsPath = resolve(apiDir, 'schema.ts')

process.env.NODE_ENV ??= 'test'
process.env.WORKER_MODE = 'off'
process.env.OPENAPI_DUMP = 'on'

async function main(): Promise<void> {
  mkdirSync(apiDir, { recursive: true })

  // Lazy-import so this file can be parsed without backend deps installed
  // (e.g. when CI runs it from a workspace cache).
  const backendMain = pathToFileURL(
    resolve(repoRoot, 'backend/src/openapi-dump.ts'),
  ).href

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mod = (await import(backendMain)) as {
    buildOpenApiDocument: () => Promise<unknown>
  }
  const document = await mod.buildOpenApiDocument()
  writeFileSync(openapiJsonPath, JSON.stringify(document, null, 2) + '\n', 'utf8')

  const result = spawnSync(
    'pnpm',
    ['exec', 'openapi-typescript', openapiJsonPath, '-o', schemaTsPath],
    { cwd: repoRoot, stdio: 'inherit', shell: process.platform === 'win32' },
  )
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }

  // openapi-typescript writes a clean file; append a header for clarity.
  // We do not modify the generated body because the drift check diffs it.
  // eslint-disable-next-line no-console
  console.log(`OpenAPI generated:\n  ${openapiJsonPath}\n  ${schemaTsPath}`)
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err instanceof Error ? err.stack ?? err.message : err)
  process.exit(1)
})
