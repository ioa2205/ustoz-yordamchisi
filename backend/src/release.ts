import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { Redis } from 'ioredis'

const require = createRequire(import.meta.url)

async function migrate(): Promise<void> {
  const directUrl = process.env.DIRECT_URL
  if (!directUrl) throw new Error('DIRECT_URL is required for release migrations')

  process.env.DATABASE_URL = directUrl
  const prismaCli = require.resolve('prisma/build/index.js')

  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [prismaCli, 'migrate', 'deploy', '--schema', 'prisma/schema.prisma'],
      { env: process.env, stdio: 'inherit' },
    )
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolve()
      else reject(new Error(`prisma migrate deploy failed (${signal ?? `exit ${code}`})`))
    })
  })
}

async function warmRedis(): Promise<void> {
  const redisUrl = process.env.REDIS_URL
  if (!redisUrl) throw new Error('REDIS_URL is required for release checks')

  const redis = new Redis(redisUrl, {
    lazyConnect: true,
    connectTimeout: 5_000,
    maxRetriesPerRequest: 1,
  })

  try {
    await redis.connect()
    await redis.ping()
  } finally {
    redis.disconnect()
  }
}

async function main(): Promise<void> {
  console.log('Running database migrations with DIRECT_URL')
  await migrate()
  console.log('Warming Redis connection')
  await warmRedis()
  console.log('Release checks passed')
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
})
