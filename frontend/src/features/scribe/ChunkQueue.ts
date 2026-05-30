import type { AudioChunkPayload } from './types'

/**
 * Holds audio chunks that have not yet been acknowledged by the server, so a
 * mid-session socket drop can re-emit them in order on reconnect without gaps
 * or duplicates.
 *
 * The server is the source of truth for `sequence`; the client only keeps the
 * tail it hasn't seen acked. `ackThrough(seq)` drops everything at or below a
 * confirmed sequence (used after we persist the last-acked sequence), and
 * `pending()` returns the ordered backlog to replay.
 *
 * Pure and dependency-free on purpose — it is unit-tested directly.
 */
export class ChunkQueue {
  private items: AudioChunkPayload[] = []

  enqueue(chunk: AudioChunkPayload): void {
    // Guard against double-enqueue of the same sequence (e.g. a retried timer).
    if (this.items.some((c) => c.sequence === chunk.sequence)) return
    this.items.push(chunk)
    this.items.sort((a, b) => a.sequence - b.sequence)
  }

  /** Drop every chunk whose sequence is <= the acknowledged sequence. */
  ackThrough(sequence: number): void {
    this.items = this.items.filter((c) => c.sequence > sequence)
  }

  /** Drop a single acknowledged chunk. */
  ack(sequence: number): void {
    this.items = this.items.filter((c) => c.sequence !== sequence)
  }

  /** Ordered backlog awaiting (re)delivery. */
  pending(): AudioChunkPayload[] {
    return [...this.items]
  }

  get size(): number {
    return this.items.length
  }

  clear(): void {
    this.items = []
  }
}
