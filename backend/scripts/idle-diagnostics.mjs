// Read-only diagnostic. Network-only is the default: opening a DB/Redis client
// while measuring idle would itself prevent a valid sleep observation.
import fs from 'node:fs'

const seconds = Math.min(
  60,
  Math.max(1, Number(process.argv.find((value) => /^\d+$/.test(value)) ?? 35)),
)
const dependencies = process.argv.includes('--dependencies')

function network() {
  return Object.fromEntries(
    fs
      .readFileSync('/proc/net/dev', 'utf8')
      .trim()
      .split('\n')
      .slice(2)
      .map((line) => {
        const [name, values] = line.split(':')
        const fields = values.trim().split(/\s+/).map(Number)
        return [
          name.trim(),
          { rxBytes: fields[0], rxPackets: fields[1], txBytes: fields[8], txPackets: fields[9] },
        ]
      }),
  )
}

function sockets() {
  const counts = {}
  for (const file of ['/proc/net/tcp', '/proc/net/tcp6']) {
    for (const line of fs.readFileSync(file, 'utf8').trim().split('\n').slice(1)) {
      const fields = line.trim().split(/\s+/)
      if (fields[3] !== '01') continue
      const port = Number.parseInt(fields[2].split(':').at(-1), 16)
      counts[port] = (counts[port] ?? 0) + 1
    }
  }
  return counts
}

const before = network()
console.log(
  JSON.stringify({
    at: new Date().toISOString(),
    seconds,
    establishedByRemotePort: sockets(),
    before,
  }),
)
await new Promise((resolve) => setTimeout(resolve, seconds * 1_000))
const after = network()
const delta = Object.fromEntries(
  Object.entries(after).map(([name, counts]) => [
    name,
    Object.fromEntries(
      Object.entries(counts).map(([key, value]) => [key, value - (before[name]?.[key] ?? 0)]),
    ),
  ]),
)
console.log(
  JSON.stringify({ at: new Date().toISOString(), establishedByRemotePort: sockets(), delta }),
)

if (dependencies) {
  const { PrismaClient } = await import('@prisma/client')
  const { Redis } = await import('ioredis')
  const { Queue } = await import('bullmq')
  const db = new PrismaClient()
  const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1 })
  try {
    const pg =
      await db.$queryRaw`SELECT backend_type, state, wait_event_type, count(*)::int AS count
      FROM pg_stat_activity WHERE datname=current_database() GROUP BY 1,2,3`
    const redisClients = {}
    for (const line of (await redis.client('LIST')).trim().split('\n')) {
      const fields = Object.fromEntries(line.split(' ').map((item) => item.split('=')))
      const key = `${fields.cmd}:${fields.flags}`
      redisClients[key] = (redisClients[key] ?? 0) + 1
    }
    const queues = {}
    for (const name of [
      'ai-generation',
      'cleanup',
      'email',
      'export',
      'recompute-risk',
      'sms',
      'sync-emaktab',
      'sync-google-calendar',
      'virus-scan',
      'admin',
    ]) {
      const queue = new Queue(name, { connection: redis })
      try {
        queues[name] = await queue.getJobCounts('active', 'wait', 'delayed', 'failed')
      } finally {
        await queue.close()
      }
    }
    console.log(
      JSON.stringify({
        at: new Date().toISOString(),
        diagnosticConnectionsIncluded: true,
        pg,
        redisClients,
        queues,
      }),
    )
  } finally {
    await db.$disconnect()
    await redis.quit()
  }
}
