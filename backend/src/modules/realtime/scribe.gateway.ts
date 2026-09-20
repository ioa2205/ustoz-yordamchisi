import { UseGuards, UseInterceptors } from '@nestjs/common'
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets'
import type { Namespace, Socket } from 'socket.io'
import { WsAuthGuard } from '../../common/guards/ws-auth.guard.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { TenantContextService } from '../../prisma/tenant-context.service.js'
import type { AuthUser } from '../../common/types/auth.types.js'
import { ClassScribeService } from '../class-scribe/class-scribe.service.js'
import { ClassScribeConsentService } from '../class-scribe/consent.service.js'
import { PresenceService } from './presence.service.js'
import { RedisAdapterService } from './redis-adapter.service.js'
import {
  SOCKET_CORS,
  scribeSessionRoom,
  type RealtimeSocketData,
} from './realtime.types.js'
import { SocketThrottleInterceptor } from './throttle.interceptor.js'
import { recordScribeAudioChunk, recordScribeAudioChunkDrop } from '@app/observability'

interface SessionPayload {
  sessionId?: unknown
}

interface AudioChunkPayload extends SessionPayload {
  sequence?: unknown
  mimeType?: unknown
  base64?: unknown
}

interface BookmarkPayload extends SessionPayload {
  atSeconds?: unknown
  note?: unknown
}

@UseGuards(WsAuthGuard)
@UseInterceptors(SocketThrottleInterceptor)
@WebSocketGateway({ namespace: '/scribe', cors: SOCKET_CORS })
export class ScribeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private namespace!: Namespace

  constructor(
    private readonly auth: WsAuthGuard,
    private readonly presence: PresenceService,
    private readonly prisma: PrismaService,
    private readonly scribe: ClassScribeService,
    private readonly consents: ClassScribeConsentService,
    private readonly redisAdapter: RedisAdapterService,
    private readonly tenant: TenantContextService,
  ) {}

  afterInit(namespace: Namespace): void {
    this.redisAdapter.registerServer(namespace)
    namespace.use((socket, next) => {
      this.auth
        .authenticate(socket)
        .then(() => next())
        .catch(() => next(new Error('UNAUTHORIZED')))
    })
  }

  async handleConnection(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (!user) {
      socket.disconnect(true)
      return
    }
    await this.presence.markConnected(user.userId, socket.id)
  }

  async handleDisconnect(socket: Socket): Promise<void> {
    const user = (socket.data as RealtimeSocketData).user
    if (user) await this.presence.markDisconnected(user.userId, socket.id)
  }

  @SubscribeMessage('joinSession')
  async joinSession(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: SessionPayload,
  ): Promise<{ ok: true; room: string } | { ok: false; error: string }> {
    const sessionId = this.readSessionId(payload)
    if (!sessionId) return { ok: false, error: 'VALIDATION_ERROR' }

    const user = (socket.data as RealtimeSocketData).user
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }

    const allowed = await this.canJoinSession(sessionId, user)
    if (!allowed) return { ok: false, error: 'FORBIDDEN' }

    const room = scribeSessionRoom(sessionId)
    await socket.join(room)
    const presence = await this.presence.getPresence(user.userId)
    this.namespace.to(room).emit('presence', {
      sessionId,
      userId: user.userId,
      presence,
    })
    this.namespace.to(room).emit('participantJoined', {
      sessionId,
      userId: user.userId,
      socketId: socket.id,
      joinedAt: new Date().toISOString(),
    })
    return { ok: true, room }
  }

  @SubscribeMessage('leaveSession')
  async leaveSession(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: SessionPayload,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const sessionId = this.readSessionId(payload)
    if (!sessionId) return { ok: false, error: 'VALIDATION_ERROR' }
    await socket.leave(scribeSessionRoom(sessionId))
    return { ok: true }
  }

  @SubscribeMessage('audioChunk')
  async audioChunk(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: AudioChunkPayload,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const user = (socket.data as RealtimeSocketData).user
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    const parsed = this.readAudioPayload(payload)
    if (!parsed) return { ok: false, error: 'VALIDATION_ERROR' }
    recordScribeAudioChunk()
    try {
      const transcript = await this.scribe.handleAudioChunk(user, parsed)
      this.namespace.to(scribeSessionRoom(parsed.sessionId)).emit('transcriptDelta', {
        sessionId: parsed.sessionId,
        sequence: transcript.sequence,
        text: transcript.text,
        isFinal: transcript.isFinal,
        startMs: transcript.startMs,
        endMs: transcript.endMs,
        speakerLabel: transcript.speakerLabel,
      })
      return { ok: true }
    } catch (err) {
      if (err instanceof BusinessException && err.code === ErrorCodes.AI_RATE_LIMITED) {
        this.namespace.to(scribeSessionRoom(parsed.sessionId)).emit('transcriptDeltaDropped', {
          sessionId: parsed.sessionId,
          sequence: parsed.sequence,
          reason: 'AI_RATE_LIMITED',
        })
        recordScribeAudioChunkDrop('AI_RATE_LIMITED')
        return { ok: false, error: 'AI_RATE_LIMITED' }
      }
      recordScribeAudioChunkDrop(errorCode(err))
      return { ok: false, error: errorCode(err) }
    }
  }

  @SubscribeMessage('bookmark')
  async bookmark(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: BookmarkPayload,
  ): Promise<{ ok: true; bookmark: unknown } | { ok: false; error: string }> {
    const user = (socket.data as RealtimeSocketData).user
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    const sessionId = this.readSessionId(payload)
    if (!sessionId || typeof payload.atSeconds !== 'number') {
      return { ok: false, error: 'VALIDATION_ERROR' }
    }
    try {
      const bookmark = await this.scribe.createBookmark(user, sessionId, {
        atSeconds: payload.atSeconds,
        ...(typeof payload.note === 'string' ? { note: payload.note } : {}),
      })
      this.namespace.to(scribeSessionRoom(sessionId)).emit('bookmarkCreated', bookmark)
      return { ok: true, bookmark }
    } catch (err) {
      return { ok: false, error: errorCode(err) }
    }
  }

  @SubscribeMessage('endSession')
  async endSession(
    @ConnectedSocket() socket: Socket,
    @MessageBody() payload: SessionPayload,
  ): Promise<{ ok: true; result: unknown } | { ok: false; error: string }> {
    const user = (socket.data as RealtimeSocketData).user
    if (!user) return { ok: false, error: 'UNAUTHORIZED' }
    const sessionId = this.readSessionId(payload)
    if (!sessionId) return { ok: false, error: 'VALIDATION_ERROR' }
    try {
      const result = await this.scribe.endSession(user, sessionId)
      this.namespace.to(scribeSessionRoom(sessionId)).emit('sessionEnded', result)
      return { ok: true, result }
    } catch (err) {
      return { ok: false, error: errorCode(err) }
    }
  }

  private readSessionId(payload: SessionPayload): string | null {
    return typeof payload?.sessionId === 'string' && payload.sessionId.length > 0
      ? payload.sessionId
      : null
  }

  /**
   * Phase 3: a socket carries no HTTP request, so the tenant scope is
   * established here from the handshake-authenticated user before ClassSession
   * (an RLS-protected table) is read.
   */
  private async canJoinSession(sessionId: string, user: AuthUser): Promise<boolean> {
    const session = await this.tenant.runForUser(user, 'ws:scribe-join', () =>
      this.prisma.classSession.findFirst({
        where: { id: sessionId, teacherId: user.userId },
        select: { id: true },
      }),
    )
    if (!session) return false
    try {
      await this.consents.requireConsent(sessionId)
      return true
    } catch {
      return false
    }
  }

  private readAudioPayload(payload: AudioChunkPayload) {
    const sessionId = this.readSessionId(payload)
    if (!sessionId) return null
    if (
      typeof payload.sequence !== 'number' ||
      typeof payload.mimeType !== 'string' ||
      typeof payload.base64 !== 'string'
    ) {
      return null
    }
    return {
      sessionId,
      sequence: payload.sequence,
      mimeType: payload.mimeType,
      base64: payload.base64,
    }
  }
}

function errorCode(err: unknown): string {
  if (err instanceof BusinessException) return err.code
  return 'INTERNAL_ERROR'
}
