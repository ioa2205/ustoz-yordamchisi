import type { TestingModuleBuilder } from '@nestjs/testing'
import { R2Client, type SignedUrlResult } from '../../../src/modules/files/r2.client.js'

interface StoredObject {
  body: Buffer
  contentType: string
}

/**
 * In-memory stand-in for {@link R2Client}. No network, no AWS SDK — `putObject`
 * writes to a Map and `getObject` reads it back, so file specs can assert
 * upload/download/copy/delete behaviour deterministically. Issued signed URLs
 * are recorded so tests can assert TTLs and key prefixes.
 */
export class MockR2Client {
  readonly store = new Map<string, StoredObject>()
  readonly signed: { kind: 'upload' | 'download'; key: string; expiresAt: Date; contentLengthLimit?: number }[] = []

  get configured(): boolean {
    return true
  }

  async getSignedUploadUrl(args: {
    key: string
    contentType: string
    contentLengthLimit: number
    expiresIn: number
  }): Promise<SignedUrlResult> {
    const expiresAt = new Date(Date.now() + args.expiresIn * 1000)
    this.signed.push({ kind: 'upload', key: args.key, expiresAt, contentLengthLimit: args.contentLengthLimit })
    return {
      url: `https://mock-r2.local/upload/${encodeURIComponent(args.key)}?exp=${args.expiresIn}`,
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
    const expiresAt = new Date(Date.now() + args.expiresIn * 1000)
    this.signed.push({ kind: 'download', key: args.key, expiresAt })
    return {
      url: `https://mock-r2.local/download/${encodeURIComponent(args.key)}?exp=${args.expiresIn}`,
      headers: {},
      expiresAt,
    }
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    this.store.set(key, { body, contentType })
  }

  async getObject(key: string): Promise<Buffer> {
    return this.store.get(key)?.body ?? Buffer.alloc(0)
  }

  async deleteObject(key: string): Promise<void> {
    this.store.delete(key)
  }

  async copyObject(fromKey: string, toKey: string): Promise<void> {
    const existing = this.store.get(fromKey)
    if (existing) this.store.set(toKey, { ...existing })
  }

  async headObject(key: string): Promise<{ ContentLength: number; ContentType: string }> {
    const obj = this.store.get(key)
    if (!obj) {
      const err = new Error('NotFound') as Error & { name: string; $metadata: { httpStatusCode: number } }
      err.name = 'NotFound'
      err.$metadata = { httpStatusCode: 404 }
      throw err
    }
    return { ContentLength: obj.body.length, ContentType: obj.contentType }
  }

  reset(): void {
    this.store.clear()
    this.signed.length = 0
  }
}

/** `createTestApp({ configure: withMockR2(mock) })`. */
export function withMockR2(mock: MockR2Client = new MockR2Client()) {
  return (builder: TestingModuleBuilder): TestingModuleBuilder =>
    builder.overrideProvider(R2Client).useValue(mock as unknown as R2Client)
}
