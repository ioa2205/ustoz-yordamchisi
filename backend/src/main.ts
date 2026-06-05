import { initOtel, initSentry } from '@app/observability'

initOtel({ serviceName: 'backend' })
initSentry({ serviceName: 'backend' })

const entrypoint =
  process.env.WORKER_MODE === 'on'
    ? import('./main.worker.bootstrap.js')
    : import('./main.http.bootstrap.js')

entrypoint
  .then(({ bootstrap }) => bootstrap())
  .catch((err) => {
    const isEnvErr = (err as { name?: string })?.name === 'EnvValidationError'
    // eslint-disable-next-line no-console
    console.error(
      JSON.stringify({
        level: 'fatal',
        msg: isEnvErr ? 'Invalid environment configuration' : 'Bootstrap failed',
        err: err instanceof Error ? err.message : String(err),
        ...(isEnvErr ? { issues: (err as { issues?: unknown }).issues } : {}),
      }),
    )
    process.exit(1)
  })
