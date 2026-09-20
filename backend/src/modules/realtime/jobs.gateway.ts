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
import { Queue, QueueEvents, type Job } from 'bullmq'
import type { Redis } from 'ioredis'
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
  private readonly events: QueueEvents[] = []
  private readonly queues = new Map<QueueName, Queue>()
  private readonly queueConnections: Redis[] = []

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
    this.attachQueueEvents()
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
    await Promise.allSettled([
      ...this.events.map((events) => events.close()),
      ...Array.from(this.queues.values()).map((queue) => queue.close()),
      ...this.queueConnections.map((connection) => connection.quit()),
    ])
  }

  private attachQueueEvents(): void {
    if (this.events.length > 0) return

    for (const name of ALL_QUEUE_NAMES) {
      const queueConnection = this.redis.client.duplicate()
      this.queueConnections.push(queueConnection)
      const queue = new Queue(name, { connection: queueConnection })
      this.queues.set(name, queue)

      const events = new QueueEvents(name, {
        connection: this.redis.client.duplicate({ maxRetriesPerRequest: null }),
      })

      events.on('progress', ({ jobId, data }) => {
        void this.emitToOwner(name, jobId, 'progress', { progress: data })
      })
      events.on('completed', ({ jobId, returnvalue }) => {
        void this.emitToOwner(name, jobId, 'completed', { result: returnvalue })
      })
      events.on('failed', ({ jobId, failedReason }) => {
        void this.emitToOwner(name, jobId, 'failed', { error: failedReason })
      })
      events.on('error', (err) => {
        this.logger.error({ queue: name, err: err.message }, 'jobs_queue_events_error')
      })
      this.events.push(events)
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
