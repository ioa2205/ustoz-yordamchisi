import { defineConfig } from 'vitest/config'
import swc from 'unplugin-swc'

export default defineConfig({
  plugins: [
    swc.vite({
      module: { type: 'es6' },
      jsc: {
        target: 'es2022',
        parser: { syntax: 'typescript', decorators: true },
        transform: {
          legacyDecorator: true,
          decoratorMetadata: true,
        },
      },
    }),
  ],
  test: {
    include: ['test/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
    environment: 'node',
    globals: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      // `json-summary` feeds the CI threshold/drop gate; `json` + `html` are
      // for local inspection; `text` prints the table at the end of a run.
      reporter: ['text', 'json-summary', 'json', 'html'],
      reportsDirectory: './coverage',
      // Count every source file, not just imported ones — an untested module
      // (e.g. calendar) should read as 0 %, not be silently omitted.
      all: true,
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.module.ts',
        'src/**/*.dto.ts',
        'src/**/*.interface.ts',
        'src/**/*.entity.ts',
        'src/**/index.ts',
        'src/main.ts',
        // Generated / framework glue with no branch logic worth asserting.
        'src/prisma/prisma.service.ts',
        'src/**/*.types.ts',
      ],
      // Phase 19 hard-fail gate. The aspirational target is 80/70; CI fails
      // below these floors. Run `pnpm --filter backend test:coverage`.
      thresholds: {
        lines: 75,
        branches: 65,
        functions: 70,
        statements: 75,
      },
    },
    // `WORKER_MODE=both` boots BullMQ processors in-process so queue specs can
    // observe job lifecycle. AppModule reads this at module-decoration time;
    // since the suite shares one fork (`singleFork: true`) the value must be
    // set here rather than per-spec.
    env: { NODE_ENV: 'test', WORKER_MODE: 'both' },
    // Test suites share one Postgres + one Redis; running them in parallel
    // races on auth tables and throttler keys. Force serial execution.
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    fileParallelism: false,
  },
})
