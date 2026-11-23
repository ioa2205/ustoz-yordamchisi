import type { RedisClient } from 'bullmq'

export async function disconnectRedis(client: RedisClient): Promise<void> {
  if (client.status === 'end') return
  await new Promise<void>((resolve) => {
    client.once('end', resolve)
    client.disconnect(false)
  })
}

/** Only connection establishment is retried. Never replay a write or transaction. */
export async function reconnectRedis(client: RedisClient, timeoutMs = 30_000): Promise<void> {
  if (client.status === 'ready') return
  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer)
      client.off('ready', ready)
    }
    const ready = () => {
      cleanup()
      resolve()
    }
    const timer = setTimeout(() => {
      cleanup()
      client.disconnect(false)
      reject(new Error('Redis cold wake timed out'))
    }, timeoutMs)
    client.once('ready', ready)
    if (client.status === 'end' || client.status === 'wait') {
      // ioredis owns retries until the bounded deadline above.
      void client.connect().catch(() => undefined)
    }
  })
}
