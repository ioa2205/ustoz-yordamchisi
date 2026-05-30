import { Injectable } from '@nestjs/common'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export interface LocalHead {
  contentLength: number
  contentType: string | null
  lastModified: Date
}

@Injectable()
export class LocalFileStore {
  private readonly root = join(process.cwd(), '.local-r2')

  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    const path = this.pathForKey(key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, body)
    await writeFile(`${path}.meta.json`, JSON.stringify({ contentType }))
  }

  async getObject(key: string): Promise<{ body: Buffer; contentType: string | null }> {
    const path = this.pathForKey(key)
    const [body, head] = await Promise.all([readFile(path), this.headObject(key)])
    return { body, contentType: head.contentType }
  }

  async headObject(key: string): Promise<LocalHead> {
    const path = this.pathForKey(key)
    const info = await stat(path)
    let contentType: string | null = null
    try {
      const meta = JSON.parse(await readFile(`${path}.meta.json`, 'utf8')) as { contentType?: string }
      contentType = meta.contentType ?? null
    } catch {
      contentType = null
    }
    return { contentLength: info.size, contentType, lastModified: info.mtime }
  }

  async deleteObject(key: string): Promise<void> {
    const trashKey = `_trash/${new Date().toISOString().slice(0, 10)}/${key}`
    await this.moveObject(key, trashKey)
  }

  async moveObject(fromKey: string, toKey: string): Promise<void> {
    const from = this.pathForKey(fromKey)
    const to = this.pathForKey(toKey)
    await mkdir(dirname(to), { recursive: true })
    await rename(from, to)
    try {
      await rename(`${from}.meta.json`, `${to}.meta.json`)
    } catch {
      // Metadata is best effort for local dev.
    }
  }

  private pathForKey(key: string): string {
    return join(this.root, ...key.split('/').filter(Boolean))
  }
}
