import { Injectable } from '@nestjs/common'
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  type HeadObjectCommandOutput,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { EnvService } from '../../config/env.service.js'

export interface SignedUrlResult {
  url: string
  headers: Record<string, string>
  expiresAt: Date
}

@Injectable()
export class R2Client {
  private readonly bucket: string | null
  private readonly client: S3Client | null

  constructor(private readonly env: EnvService) {
    const accountId = env.get('R2_ACCOUNT_ID')
    const accessKeyId = env.get('R2_ACCESS_KEY_ID')
    const secretAccessKey = env.get('R2_SECRET_ACCESS_KEY')
    const bucket = env.get('R2_BUCKET_PRIVATE')
    this.bucket = bucket ?? null
    this.client =
      accountId && accessKeyId && secretAccessKey && bucket
        ? new S3Client({
            endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
            region: 'auto',
            credentials: { accessKeyId, secretAccessKey },
            forcePathStyle: true,
            requestChecksumCalculation: 'WHEN_REQUIRED',
          } as never)
        : null
  }

  get configured(): boolean {
    return Boolean(this.client && this.bucket)
  }

  async getSignedUploadUrl(args: {
    key: string
    contentType: string
    contentLengthLimit: number
    expiresIn: number
  }): Promise<SignedUrlResult> {
    const client = this.requireClient()
    const expiresAt = new Date(Date.now() + args.expiresIn * 1000)
    const command = new PutObjectCommand({
      Bucket: this.requireBucket(),
      Key: args.key,
      ContentType: args.contentType,
      ContentLength: args.contentLengthLimit,
    })
    return {
      url: await getSignedUrl(client, command, { expiresIn: args.expiresIn }),
      headers: { 'content-type': args.contentType },
      expiresAt,
    }
  }

  async getSignedDownloadUrl(args: {
    key: string
    expiresIn: number
    asAttachment?: boolean
    filename?: string
  }): Promise<SignedUrlResult> {
    const client = this.requireClient()
    const expiresAt = new Date(Date.now() + args.expiresIn * 1000)
    const command = new GetObjectCommand({
      Bucket: this.requireBucket(),
      Key: args.key,
      ...(args.asAttachment
        ? {
            ResponseContentDisposition: `attachment; filename="${sanitizeFilename(
              args.filename ?? args.key.split('/').at(-1) ?? 'download',
            )}"`,
          }
        : {}),
    })
    return {
      url: await getSignedUrl(client, command, { expiresIn: args.expiresIn }),
      headers: {},
      expiresAt,
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.requireClient().send(
      new DeleteObjectCommand({ Bucket: this.requireBucket(), Key: key }),
    )
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.requireClient().send(
      new PutObjectCommand({
        Bucket: this.requireBucket(),
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    )
  }

  async getObject(key: string): Promise<Buffer> {
    const result = await this.requireClient().send(
      new GetObjectCommand({ Bucket: this.requireBucket(), Key: key }),
    )
    if (!result.Body) return Buffer.alloc(0)
    return Buffer.from(await result.Body.transformToByteArray())
  }

  async headObject(key: string): Promise<HeadObjectCommandOutput> {
    return this.requireClient().send(
      new HeadObjectCommand({ Bucket: this.requireBucket(), Key: key }),
    )
  }

  async copyObject(fromKey: string, toKey: string): Promise<void> {
    await this.requireClient().send(
      new CopyObjectCommand({
        Bucket: this.requireBucket(),
        Key: toKey,
        CopySource: `${this.requireBucket()}/${encodeR2CopySource(fromKey)}`,
      }),
    )
  }

  private requireClient(): S3Client {
    if (!this.client) {
      throw new Error('R2 is not configured')
    }
    return this.client
  }

  private requireBucket(): string {
    if (!this.bucket) {
      throw new Error('R2 private bucket is not configured')
    }
    return this.bucket
  }
}

function sanitizeFilename(value: string): string {
  return value.replace(/["\r\n\\/]/g, '_')
}

function encodeR2CopySource(key: string): string {
  return key.split('/').map(encodeURIComponent).join('/')
}
