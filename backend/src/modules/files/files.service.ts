import { Injectable } from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { ulid } from 'ulid'
import type { AuthUser } from '../../common/types/auth.types.js'
import { BusinessException } from '../../common/exceptions/business.exception.js'
import { ErrorCodes } from '../../common/errors/error-codes.js'
import { EnvService } from '../../config/env.service.js'
import { RedisService } from '../../redis/redis.service.js'
import { PrismaService } from '../../prisma/prisma.service.js'
import { VirusScanProducer } from '../jobs/producers/virus-scan.producer.js'
import { LocalFileStore } from './local-file-store.js'
import { R2Client } from './r2.client.js'
import type { UploadKind, UploadUrlInput } from './files.schemas.js'

const UPLOAD_TTL_SECONDS = 15 * 60
const DOWNLOAD_TTL_SECONDS = 5 * 60
const IMAGE_CONTENT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])

const ALLOWLIST: Record<UploadKind, { contentTypes: string[]; maxBytes: number }> = {
  'lesson-image': { contentTypes: ['image/png', 'image/jpeg', 'image/webp'], maxBytes: 8 * 1024 * 1024 },
  resource: {
    contentTypes: ['application/pdf', 'image/png', 'image/jpeg', 'text/plain'],
    maxBytes: 25 * 1024 * 1024,
  },
  avatar: { contentTypes: ['image/png', 'image/jpeg', 'image/webp'], maxBytes: 3 * 1024 * 1024 },
  'scribe-chunk': { contentTypes: ['audio/webm', 'audio/ogg', 'audio/wav'], maxBytes: 512 * 1024 },
  'presentation-image': { contentTypes: ['image/png', 'image/jpeg', 'image/webp'], maxBytes: 10 * 1024 * 1024 },
  'quiz-scan': { contentTypes: ['image/png', 'image/jpeg', 'application/pdf'], maxBytes: 15 * 1024 * 1024 },
}

interface PendingUpload {
  userId: string
  kind: UploadKind
  key: string
  contentType: string
  sizeBytes: number
  createdAt: string
}

@Injectable()
export class FilesService {
  constructor(
    private readonly r2: R2Client,
    private readonly local: LocalFileStore,
    private readonly redis: RedisService,
    private readonly prisma: PrismaService,
    private readonly virusScan: VirusScanProducer,
    private readonly env: EnvService,
  ) {}

  async createUploadUrl(user: AuthUser, input: UploadUrlInput) {
    this.validateUpload(input.kind, input.contentType, input.sizeBytes)
    const key = this.keyForUpload(user.userId, input)
    const pending: PendingUpload = {
      userId: user.userId,
      kind: input.kind,
      key,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      createdAt: new Date().toISOString(),
    }
    await this.savePending(pending)

    if (this.r2.configured) {
      const signed = await this.r2.getSignedUploadUrl({
        key,
        contentType: input.contentType,
        contentLengthLimit: input.sizeBytes,
        expiresIn: UPLOAD_TTL_SECONDS,
      })
      return {
        key,
        uploadUrl: signed.url,
        method: 'PUT' as const,
        headers: signed.headers,
        expiresAt: signed.expiresAt.toISOString(),
      }
    }

    const token = ulid()
    await this.redis.setJson(`files:local-upload:${token}`, { key }, UPLOAD_TTL_SECONDS)
    const base = this.env.get('BACKEND_PUBLIC_URL').replace(/\/$/, '')
    return {
      key,
      uploadUrl: `${base}/api/v1/files/local-upload/${token}`,
      method: 'PUT' as const,
      headers: { 'content-type': input.contentType },
      expiresAt: new Date(Date.now() + UPLOAD_TTL_SECONDS * 1000).toISOString(),
    }
  }

  async receiveLocalUpload(token: string, body: Buffer, contentType: string | undefined): Promise<void> {
    const mapped = await this.redis.getJson<{ key: string }>(`files:local-upload:${token}`)
    if (!mapped) throw notFound('Upload URL expired')
    const pending = await this.getPending(mapped.key)
    if (!pending) throw notFound('Upload metadata expired')
    if ((contentType ?? '').split(';')[0] !== pending.contentType) {
      throw new BusinessException({
        status: 415,
        code: ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
        message: 'Uploaded content type does not match the signed upload',
      })
    }
    if (body.byteLength !== pending.sizeBytes) {
      throw new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Uploaded size does not match the signed upload request',
      })
    }
    this.assertImageMagicBytes(pending.contentType, body)
    await this.local.putObject(pending.key, body, pending.contentType)
  }

  async confirmUploaded(user: AuthUser, key: string, sha256?: string) {
    await this.assertOwned(user.userId, key)
    const pending = await this.getPending(key)
    if (!pending) throw notFound('Upload metadata expired')
    if (pending.userId !== user.userId) throw forbidden()
    const head = await this.head(key)
    if (head.contentLength !== pending.sizeBytes) {
      await this.rejectUploadedObject(key, new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Uploaded size does not match the signed upload request',
        details: { expected: pending.sizeBytes, actual: head.contentLength },
      }))
    }
    if (head.contentType?.split(';')[0] !== pending.contentType) {
      await this.rejectUploadedObject(key, new BusinessException({
        status: 409,
        code: ErrorCodes.CONFLICT,
        message: 'Uploaded content type does not match the signed upload request',
      }))
    }
    if (IMAGE_CONTENT_TYPES.has(pending.contentType)) {
      const body = await this.readObject(key)
      try {
        this.assertImageMagicBytes(pending.contentType, body)
      } catch (err) {
        await this.rejectUploadedObject(key, err)
      }
    }
    await this.virusScan.enqueue({ userId: user.userId, key, ...(sha256 ? { sha256 } : {}) })
    await this.redis.del(`files:pending:${key}`)
    return { ok: true as const, scanQueued: true as const }
  }

  async getDownloadUrl(user: AuthUser, key: string) {
    await this.assertOwned(user.userId, key)
    await this.head(key)
    if (this.r2.configured) {
      const signed = await this.r2.getSignedDownloadUrl({ key, expiresIn: DOWNLOAD_TTL_SECONDS })
      return { url: signed.url, expiresAt: signed.expiresAt.toISOString() }
    }
    const token = ulid()
    await this.redis.setJson(`files:local-download:${token}`, { key, userId: user.userId }, DOWNLOAD_TTL_SECONDS)
    const base = this.env.get('BACKEND_PUBLIC_URL').replace(/\/$/, '')
    return {
      url: `${base}/api/v1/files/local-download/${token}`,
      expiresAt: new Date(Date.now() + DOWNLOAD_TTL_SECONDS * 1000).toISOString(),
    }
  }

  async readLocalDownload(token: string) {
    const mapped = await this.redis.getJson<{ key: string }>(`files:local-download:${token}`)
    if (!mapped) throw notFound('Download URL expired')
    return this.local.getObject(mapped.key)
  }

  async softDelete(user: AuthUser, key: string): Promise<void> {
    await this.assertOwned(user.userId, key)
    await this.head(key)
    const trashKey = `_trash/${new Date().toISOString().slice(0, 10)}/${key}`
    if (this.r2.configured) {
      await this.r2.copyObject(key, trashKey)
      await this.r2.deleteObject(key)
    } else {
      await this.local.moveObject(key, trashKey)
    }
  }

  async markScanned(user: AuthUser, key: string, status: 'OK' | 'INFECTED') {
    await this.assertOwned(user.userId, key)
    await this.redis.setJson(`files:scan:${key}`, { status, scannedAt: new Date().toISOString() })
    return { ok: true as const }
  }

  keyForUpload(userId: string, input: UploadUrlInput): string {
    if (input.kind === 'avatar') return `private/avatars/${userId}`
    if (input.kind === 'scribe-chunk' && input.sessionId && input.sequence !== undefined) {
      return `private/scribe/${input.sessionId}/${input.sequence}.${extFor(input.contentType)}`
    }
    if (input.kind === 'lesson-image' && input.lessonId) {
      return `private/ai/lessons/${input.lessonId}/${randomUUID()}.${extFor(input.contentType)}`
    }
    return `private/uploads/${yyyyMm()}/${userId}/${randomUUID()}.${extFor(input.contentType)}`
  }

  private async head(key: string): Promise<{ contentLength: number; contentType: string | null }> {
    try {
      if (this.r2.configured) {
        const head = await this.r2.headObject(key)
        return {
          contentLength: Number(head.ContentLength ?? 0),
          contentType: head.ContentType ?? null,
        }
      }
      const head = await this.local.headObject(key)
      return { contentLength: head.contentLength, contentType: head.contentType }
    } catch {
      throw notFound('File not found')
    }
  }

  private async readObject(key: string): Promise<Buffer> {
    try {
      if (this.r2.configured) return this.r2.getObject(key)
      return (await this.local.getObject(key)).body
    } catch {
      throw notFound('File not found')
    }
  }

  private async rejectUploadedObject(key: string, err: unknown): Promise<never> {
    try {
      if (this.r2.configured) await this.r2.deleteObject(key)
      else await this.local.deleteObject(key)
    } finally {
      await this.redis.del(`files:pending:${key}`)
    }
    throw err
  }

  private assertImageMagicBytes(contentType: string, body: Buffer): void {
    if (!IMAGE_CONTENT_TYPES.has(contentType)) return
    if (matchesImageSignature(contentType, body)) return
    throw new BusinessException({
      status: 415,
      code: ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
      message: 'Uploaded image bytes do not match the declared content type',
    })
  }

  private validateUpload(kind: UploadKind, contentType: string, sizeBytes: number): void {
    const policy = ALLOWLIST[kind]
    const normalized = contentType.split(';')[0]?.toLowerCase() ?? ''
    if (!policy.contentTypes.includes(normalized)) {
      throw new BusinessException({
        status: 415,
        code: ErrorCodes.UNSUPPORTED_MEDIA_TYPE,
        message: 'Content type is not allowed for this upload kind',
      })
    }
    if (sizeBytes > policy.maxBytes) {
      throw new BusinessException({
        status: 413,
        code: ErrorCodes.PAYLOAD_TOO_LARGE,
        message: 'File exceeds the upload size limit',
        details: { maxBytes: policy.maxBytes },
      })
    }
  }

  private async assertOwned(userId: string, key: string): Promise<void> {
    const normalized = key.replace(/^\/+/, '')
    const allowed =
      normalized.startsWith(`private/uploads/`) && normalized.includes(`/${userId}/`) ||
      normalized === `private/avatars/${userId}` ||
      normalized.startsWith(`private/exports/${userId}/`)
    if (allowed) return
    const scribeMatch = /^private\/scribe\/([^/]+)\//.exec(normalized)
    if (scribeMatch?.[1]) {
      const row = await this.prisma.classSession.findFirst({
        where: { id: scribeMatch[1], teacherId: userId },
        select: { id: true },
      })
      if (row) return
    }
    const lessonMatch = /^private\/ai\/lessons\/([^/]+)\//.exec(normalized)
    if (lessonMatch?.[1]) {
      const row = await this.prisma.lessonPlan.findFirst({
        where: { id: lessonMatch[1], ownerId: userId, deletedAt: null },
        select: { id: true },
      })
      if (row) return
    }
    throw forbidden()
  }

  private async savePending(upload: PendingUpload): Promise<void> {
    await this.redis.setJson(`files:pending:${upload.key}`, upload, UPLOAD_TTL_SECONDS)
  }

  private async getPending(key: string): Promise<PendingUpload | null> {
    return this.redis.getJson<PendingUpload>(`files:pending:${key}`)
  }
}

function yyyyMm(): string {
  const now = new Date()
  return `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`
}

function extFor(contentType: string): string {
  const type = contentType.split(';')[0]?.toLowerCase()
  if (type === 'image/jpeg') return 'jpg'
  if (type === 'image/png') return 'png'
  if (type === 'image/webp') return 'webp'
  if (type === 'application/pdf') return 'pdf'
  if (type === 'audio/ogg') return 'ogg'
  if (type === 'audio/wav') return 'wav'
  if (type === 'text/plain') return 'txt'
  return 'webm'
}

function notFound(message: string): BusinessException {
  return new BusinessException({ status: 404, code: ErrorCodes.NOT_FOUND, message })
}

function forbidden(): BusinessException {
  return new BusinessException({ status: 403, code: ErrorCodes.FORBIDDEN, message: 'File access denied' })
}

function matchesImageSignature(contentType: string, body: Buffer): boolean {
  if (contentType === 'image/png') {
    return body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  }
  if (contentType === 'image/jpeg') {
    return body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff
  }
  if (contentType === 'image/webp') {
    return body.subarray(0, 4).toString('ascii') === 'RIFF' && body.subarray(8, 12).toString('ascii') === 'WEBP'
  }
  return false
}
