import { Injectable } from '@nestjs/common'
import { LocalFileStore } from '../files/local-file-store.js'
import { R2Client } from '../files/r2.client.js'

@Injectable()
export class ScribeStorageService {
  constructor(
    private readonly r2: R2Client,
    private readonly local: LocalFileStore,
  ) {}

  prefix(sessionId: string): string {
    return `private/scribe/${sessionId}/`
  }

  chunkKey(sessionId: string, sequence: number, mimeType: string): string {
    const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('wav') ? 'wav' : 'webm'
    return `${this.prefix(sessionId)}${sequence}.${ext}`
  }

  fullKey(sessionId: string): string {
    return `${this.prefix(sessionId)}full.webm`
  }

  async putObject(key: string, body: Buffer): Promise<void> {
    if (this.r2.configured) {
      await this.r2.putObject(key, body, 'audio/webm')
      return
    }
    await this.local.putObject(key, body, 'audio/webm')
  }

  async assembleWebm(sessionId: string, keys: string[]): Promise<string> {
    const buffers = await Promise.all(
      keys.map(async (key) => {
        if (this.r2.configured) return this.r2.getObject(key)
        return (await this.local.getObject(key)).body
      }),
    )
    const key = this.fullKey(sessionId)
    await this.putObject(key, Buffer.concat(buffers))
    return key
  }
}
