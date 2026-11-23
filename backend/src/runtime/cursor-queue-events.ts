import { QueueEvents, type QueueEventsListener } from 'bullmq'
import type { Redis } from 'ioredis'

const STREAM_EVENTS: Array<keyof QueueEventsListener> = [
  'active',
  'added',
  'cleaned',
  'completed',
  'debounced',
  'deduplicated',
  'delayed',
  'drained',
  'duplicated',
  'failed',
  'paused',
  'progress',
  'removed',
  'resumed',
  'retries-exhausted',
  'stalled',
  'waiting',
  'waiting-children',
]

/** Retain the stream cursor across a pause. Never use '$' when resuming: that
 * would silently skip completions produced while this instance was idle. */
export class CursorQueueEvents extends QueueEvents {
  lastStreamId: string
  private consuming?: Promise<void>

  private constructor(name: string, redis: Redis, lastEventId: string) {
    // Pass OPTIONS, not a duplicate Redis instance. QueueEvents duplicates an
    // instance itself, leaving the caller's original duplicate open otherwise.
    super(name, {
      connection: { ...redis.options, maxRetriesPerRequest: null },
      lastEventId,
      autorun: false,
    })
    this.lastStreamId = lastEventId
    for (const event of STREAM_EVENTS) {
      this.on(event, (...args: unknown[]) => {
        const id = args.at(-1)
        if (typeof id === 'string' && /^\d+-\d+$/.test(id)) this.lastStreamId = id
      })
    }
  }

  static async create(name: string, redis: Redis, cursor?: string): Promise<CursorQueueEvents> {
    const lastEventId =
      cursor ??
      (await redis.xrevrange(`bull:${name}:events`, '+', '-', 'COUNT', 1))[0]?.[0] ??
      '0-0'
    return new CursorQueueEvents(name, redis, lastEventId)
  }

  start(): void {
    this.consuming = this.run().catch((error: Error) => {
      this.emit('error', error)
    })
  }

  async stop(): Promise<void> {
    await this.close()
    await this.consuming
  }
}
