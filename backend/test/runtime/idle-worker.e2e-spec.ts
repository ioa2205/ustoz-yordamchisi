import { randomUUID } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { Queue } from 'bullmq'
import { Redis } from 'ioredis'
import { IdleWorker } from '../../src/runtime/idle-worker.js'
import { CursorQueueEvents } from '../../src/runtime/cursor-queue-events.js'

// These tests remove ONLY their random test queue. Refuse non-test Redis.
const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:56379/0'
const address = new URL(redisUrl)
if (!['127.0.0.1', 'localhost'].includes(address.hostname) || address.port !== '56379') {
  throw new Error('Idle worker tests require the isolated Redis on localhost:56379')
}
const connection = { host: address.hostname, port: Number(address.port) }

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('idle with real BullMQ and Redis', () => {
  it('drains active work, retains queued/delayed jobs and sessions, and resumes the same worker', async () => {
    const name = `idle-test-${randomUUID()}`
    const queue = new Queue(name, { connection })
    const observer = new Redis(redisUrl)
    const started = deferred()
    const finish = deferred()
    const processed: string[] = []
    const worker = new IdleWorker(
      name,
      async (job) => {
        processed.push(job.name)
        if (job.name === 'active') {
          started.resolve()
          await finish.promise
        }
        return { saved: job.name }
      },
      { connection, concurrency: 1 },
    )
    const sessionKey = `sess:${name}`
    try {
      await observer.set(
        sessionKey,
        JSON.stringify({ userId: 'signed-in-before-idle' }),
        'EX',
        3600,
      )
      const active = await queue.add('active', { data: 'keep-active-data' })
      await started.promise
      const draining = worker.drainForIdle()
      const waiting = await queue.add('waiting', { data: 'keep-queued-data' })
      const delayed = await queue.add(
        'delayed',
        { data: 'keep-delayed-data' },
        { delay: 3_600_000 },
      )
      expect(processed).toEqual(['active'])
      expect((await queue.getJob(active.id!))?.data).toEqual({ data: 'keep-active-data' })
      finish.resolve()
      await draining
      await worker.suspendConnections()
      expect((await worker.client).status).toBe('end')
      expect(await (await queue.getJob(active.id!))?.getState()).toBe('completed')
      expect(await (await queue.getJob(waiting.id!))?.getState()).toBe('waiting')
      expect(await (await queue.getJob(delayed.id!))?.getState()).toBe('delayed')
      expect(await observer.get(sessionKey)).toContain('signed-in-before-idle')
      expect(await observer.ttl(sessionKey)).toBeGreaterThan(3500)

      await worker.resumeConnections()
      worker.resume()
      await vi.waitFor(async () => {
        expect(await (await queue.getJob(waiting.id!))?.getState()).toBe('completed')
      })
      expect(processed).toEqual(['active', 'waiting'])
      expect((await queue.getJob(waiting.id!))?.returnvalue).toEqual({ saved: 'waiting' })
      expect(await (await queue.getJob(delayed.id!))?.getState()).toBe('delayed')
    } finally {
      finish.resolve()
      await worker.resumeConnections()
      await worker.close()
      await queue.obliterate({ force: true })
      await observer.del(sessionKey)
      await Promise.all([queue.close(), observer.quit()])
    }
  })

  it('replays missed completion events once from the saved cursor and releases its reader connection', async () => {
    const name = `idle-events-test-${randomUUID()}`
    const queue = new Queue(name, { connection })
    const observer = new Redis(redisUrl)
    const worker = new IdleWorker(name, async (job) => ({ value: job.name }), { connection })
    const received: string[] = []
    let events = await CursorQueueEvents.create(name, observer)
    const attach = (listener: CursorQueueEvents) => {
      listener.on('error', () => undefined)
      listener.on('completed', ({ jobId }) => received.push(jobId))
      listener.start()
    }
    try {
      attach(events)
      const first = await queue.add('first', {})
      await vi.waitFor(() => expect(received).toEqual([first.id]))
      await events.stop()
      expect((await events.client).status).toBe('end')
      const cursor = events.lastStreamId
      const second = await queue.add('completed-while-listener-idle', {})
      await vi.waitFor(async () =>
        expect(await (await queue.getJob(second.id!))?.getState()).toBe('completed'),
      )
      events = await CursorQueueEvents.create(name, observer, cursor)
      attach(events)
      await vi.waitFor(() => expect(received).toEqual([first.id, second.id]))
    } finally {
      await events.stop()
      await worker.close()
      await queue.obliterate({ force: true })
      await Promise.all([queue.close(), observer.quit()])
    }
  })
})
