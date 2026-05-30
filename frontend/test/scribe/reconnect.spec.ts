import { describe, expect, it } from 'vitest'
import { ChunkQueue } from '@/features/scribe/ChunkQueue'
import type { AudioChunkPayload } from '@/features/scribe/types'

function chunk(sequence: number): AudioChunkPayload {
  return { sessionId: 'sess-1', sequence, mimeType: 'audio/webm', base64: 'AAAA' }
}

describe('ChunkQueue — reconnection queueing + replay', () => {
  it('queues chunks emitted while offline and replays them in order', () => {
    const q = new ChunkQueue()
    // Socket is down: chunks pile up locally.
    q.enqueue(chunk(0))
    q.enqueue(chunk(1))
    q.enqueue(chunk(2))
    expect(q.size).toBe(3)

    // On reconnect we replay everything still pending, in sequence order.
    const replay = q.pending().map((c) => c.sequence)
    expect(replay).toEqual([0, 1, 2])
  })

  it('drops chunks the server acknowledged so a reconnect does not duplicate them', () => {
    const q = new ChunkQueue()
    ;[0, 1, 2, 3].forEach((s) => q.enqueue(chunk(s)))

    // Individual acks arrive.
    q.ack(1)
    expect(q.pending().map((c) => c.sequence)).toEqual([0, 2, 3])

    // After persisting the last-acked sequence, drop everything through it.
    q.ackThrough(2)
    expect(q.pending().map((c) => c.sequence)).toEqual([3])
  })

  it('never double-enqueues the same sequence (retried timers)', () => {
    const q = new ChunkQueue()
    q.enqueue(chunk(5))
    q.enqueue(chunk(5))
    expect(q.size).toBe(1)
  })

  it('replays in sequence order even when chunks were queued out of order', () => {
    const q = new ChunkQueue()
    q.enqueue(chunk(3))
    q.enqueue(chunk(1))
    q.enqueue(chunk(2))
    expect(q.pending().map((c) => c.sequence)).toEqual([1, 2, 3])
  })

  it('models a full disconnect→reconnect cycle without gaps or dupes', () => {
    const q = new ChunkQueue()
    // Live: 0 and 1 sent + acked.
    q.enqueue(chunk(0))
    q.enqueue(chunk(1))
    q.ackThrough(1)
    expect(q.size).toBe(0)

    // Drop: 2,3,4 produced while offline.
    q.enqueue(chunk(2))
    q.enqueue(chunk(3))
    q.enqueue(chunk(4))

    // Reconnect: replay the backlog from lastAcked+1.
    expect(q.pending().map((c) => c.sequence)).toEqual([2, 3, 4])
    // Server acks them as they land.
    q.ack(2)
    q.ack(3)
    q.ack(4)
    expect(q.size).toBe(0)
  })
})
