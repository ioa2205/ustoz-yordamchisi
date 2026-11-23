import {
  Logger,
  type OnApplicationShutdown,
  UseGuards,
} from '@nestjs/common'
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import { Queue, type Job } from 'bullmq'
import { CursorQueueEvents } from '../../runtime/cursor-queue-events.js'
import type { Namespace, Socket } from 'socket.io'
import { WsAuthGuard } from '../../common/guards/ws-auth.guard.js'
import { RedisService } from '../../redis/redis.service.js'
import {
  ALL_QUEUE_NAMES,
  QueueName,
  SYSTEM_JOB_OWNER,
  type JobDataByQueue,
} from '../jobs/queues.js'
import { NotificationsService } from '../notifications/in-app/notifications.service.js'
import { PresenceService } from './presence.service.js'
import { RedisAdapterService } from './redis-adapter.service.js'
import { SOCKET_CORS, userRoom, type RealtimeSocketData } from './realtime.types.js'
import { onUserRealtimeEvent } from './realtime-events.js'

type QueueJob = Job<JobDataByQueue[QueueName], unknown, string>

/**
 * Queues whose result the user asked for and is waiting on — they get an
 * in-app notification when a job finishes. The others (email, SMS, risk
 * recomputes, virus scans, clean-ups) are plumbing: their events still reach
 * the socket, but a teacher's bell shouldn't say "Recompute Risk ready".
 */
const NOTIFYING_QUEUES: ReadonlySet<QueueName> = new Set([
  QueueName.AiGeneration,
  QueueName.Export,
  QueueName.SyncGoogleCalendar,
  QueueName.SyncEmaktab,
  QueueName.Admin,
])

@UseGuards(WsAuthGuard)
@WebSocketGateway({ namespace: '/jobs', cors: SOCKET_CORS })
export class JobsGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnApplicationShutdown
{
  private readonly logger = new Logger(JobsGateway.name)
  private readonly events: CursorQueueEvents[] = []
  private readonly queues = new Map<QueueName, Queue>()
  private readonly cursors = new Map<QueueName, string>()
  private readonly pending = new Set<Promise<void>>()
  private starting?: Promise<void>

  @WebSocketServer()
  private namespace!: Namespace

  constructor(
    private readonly auth: WsAuthGuard,
    private readonly presence: PresenceService,
    private readonly redis: RedisService,
    private readonly redisAdapter: RedisAdapterService,
    private readonly notifications: NotificationsService,
  ) {}

  afterInit(namespace: Namespace): void {
    this.redisAdapter.registerServer(namespace)
    namespace.use((socket, next) => {
      this.auth
        .authenticate(socket)
        .then(() => next())
        .catch(() => next(new Error('UNAUTHORIZED')))
    })
    this.starting = this.attachQueueEvents()
    void this.starting.catch((error: Error) => this.logger.error({ error: error.message }, 'jobs_events_start_failed'))
    onUserRealtimeEvent(({ userId, event, payload }) => {
      this.namespace.to(userRoom(userId)).emit(event, payload)
    })
  }

  async handleConnection(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (!user) {
      socket.disconnect(true)
      return
    }
    await socket.join(userRoom(user.userId))
    await this.presence.markConnected(user.userId, socket.id)
  }

  async handleDisconnect(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (user) await this.presence.markDisconnected(user.userId, socket.id)
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pauseForIdle()
  }

  async pauseForIdle(): Promise<void> {
    await this.starting
    await Promise.all(this.events.map(async (events) => {
      await events.stop()
      this.cursors.set(events.name as QueueName, events.lastStreamId)
    }))
    this.events.length = 0
    // Completion notifications must be persisted before releasing Postgres.
    await Promise.all(this.pending)
    await Promise.all(Array.from(this.queues.values()).map((queue) => queue.close()))
    this.queues.clear()
  }

  async resumeAfterIdle(): Promise<void> {
    if (this.events.length > 0) return
    this.starting = this.attachQueueEvents()
    await this.starting
  }

  private track(work: Promise<void>): void {
    const handled = work.catch((error: Error) => {
      this.logger.warn({ error: error.message }, 'jobs_event_delivery_failed')
    })
    this.pending.add(handled)
    void handled.finally(() => this.pending.delete(handled))
  }

  private async attachQueueEvents(): Promise<void> {
    if (this.events.length > 0) return

    for (const name of ALL_QUEUE_NAMES) {
      const queue = new Queue(name, { connection: { ...this.redis.client.options } })
      this.queues.set(name, queue)

      const events = await CursorQueueEvents.create(name, this.redis.client, this.cursors.get(name))

      events.on('progress', ({ jobId, data }) => {
        this.track(this.emitToOwner(name, jobId, 'progress', { progress: data }))
      })
      events.on('completed', ({ jobId, returnvalue }) => {
        this.track(this.emitToOwner(name, jobId, 'completed', { result: returnvalue }))
      })
      events.on('failed', ({ jobId, failedReason }) => {
        this.track(this.emitToOwner(name, jobId, 'failed', { error: failedReason }))
      })
      events.on('error', (err) => {
        this.logger.error({ queue: name, err: err.message }, 'jobs_queue_events_error')
      })
      this.events.push(events)
      events.start()
    }
  }

  private async emitToOwner(
    queueName: QueueName,
    jobId: string,
    event: 'progress' | 'completed' | 'failed',
    data: Record<string, unknown>,
  ): Promise<void> {
    const queue = this.queues.get(queueName)
    if (!queue) return
    const job = (await queue.getJob(jobId)) as QueueJob | undefined
    const userId = job?.data?.userId
    if (!userId) return
    // Scheduled/cron jobs carry the `system` sentinel rather than a real user
    // id (see AdminJobsProducer.registerRepeatable). There is nobody to notify,
    // and Notification.userId is a foreign key — inserting would fail.
    if (userId === SYSTEM_JOB_OWNER) return

    this.namespace.to(userRoom(userId)).emit(event, {
      queue: queueName,
      jobId,
      name: job.name,
      ...data,
    })

    if ((event === 'completed' || event === 'failed') && NOTIFYING_QUEUES.has(queueName)) {
      try {
        await this.notifications.create({
          userId,
          type: event === 'completed' ? 'job_completed' : 'job_failed',
          title:
            event === 'completed'
              ? `${humanizeQueue(queueName)} ready`
              : `${humanizeQueue(queueName)} failed`,
          body:
            event === 'failed'
              ? typeof data.error === 'string'
                ? data.error
                : null
              : null,
          payload: { queue: queueName, jobId, jobName: job.name },
        })
      } catch (err) {
        this.logger.warn(
          { err: (err as Error).message, queue: queueName, jobId },
          'jobs_notification_create_failed',
        )
      }
    }
  }
}

function humanizeQueue(queueName: string): string {
  return queueName
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}
