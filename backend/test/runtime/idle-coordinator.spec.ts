import { describe, expect, it, vi } from 'vitest'
import { IdleCoordinator, type IdleResources } from '../../src/runtime/idle-coordinator.js'

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function setup(enabled = true) {
  let now = 0
  const resources: IdleResources = {
    hasClients: vi.fn(() => false),
    quiesce: vi.fn(async () => undefined),
    suspend: vi.fn(async () => undefined),
    resume: vi.fn(async () => undefined),
  }
  const coordinator = new IdleCoordinator(resources, enabled, 100, () => now)
  return {
    coordinator,
    resources,
    advance: (ms = 101) => {
      now += ms
    },
  }
}

describe('idle coordination', () => {
  it('does no idle work with the rollback setting disabled', async () => {
    const { coordinator, resources, advance } = setup(false)
    advance()
    const release = await coordinator.enter()
    release()
    await coordinator.tryIdle()
    expect(coordinator.snapshot().state).toBe('disabled')
    expect(resources.quiesce).not.toHaveBeenCalled()
  })

  it('waits for inactivity and retains an in-flight request', async () => {
    const { coordinator, resources, advance } = setup()
    const release = await coordinator.enter()
    advance()
    await coordinator.tryIdle()
    expect(resources.quiesce).not.toHaveBeenCalled()
    release()
    release() // Response/error hooks may both complete; the lease is idempotent.
    await coordinator.tryIdle()
    expect(resources.quiesce).not.toHaveBeenCalled()
    advance()
    await coordinator.tryIdle()
    expect(coordinator.snapshot()).toMatchObject({ state: 'idle', activeWork: 0 })
  })

  it('keeps a live recording/socket awake', async () => {
    const { coordinator, resources, advance } = setup()
    vi.mocked(resources.hasClients).mockReturnValue(true)
    advance()
    await coordinator.tryIdle()
    expect(resources.quiesce).not.toHaveBeenCalled()
  })

  it('never disconnects a long-running job while draining', async () => {
    const { coordinator, resources, advance } = setup()
    const job = deferred()
    vi.mocked(resources.quiesce).mockReturnValue(job.promise)
    advance()
    const idle = coordinator.tryIdle()
    advance(1_000_000)
    await coordinator.tryIdle()
    expect(coordinator.snapshot().state).toBe('draining')
    expect(resources.suspend).not.toHaveBeenCalled()
    job.resolve()
    await idle
    expect(coordinator.snapshot().state).toBe('idle')
  })

  it('admits a returning user immediately during a long drain and cancels idle', async () => {
    const { coordinator, resources, advance } = setup()
    const job = deferred()
    vi.mocked(resources.quiesce).mockReturnValue(job.promise)
    advance()
    const idle = coordinator.tryIdle()
    const release = await coordinator.enter()
    expect(coordinator.snapshot().activeWork).toBe(1)
    job.resolve()
    await idle
    expect(resources.suspend).not.toHaveBeenCalled()
    expect(resources.resume).toHaveBeenCalledOnce()
    release()
  })

  it('serializes wake for simultaneous requests with saved sessions', async () => {
    const { coordinator, resources, advance } = setup()
    advance()
    await coordinator.tryIdle()
    const wake = deferred()
    vi.mocked(resources.resume).mockReturnValue(wake.promise)
    const requests = [coordinator.enter(), coordinator.enter(), coordinator.enter()]
    expect(resources.resume).toHaveBeenCalledOnce()
    expect(coordinator.snapshot().state).toBe('waking')
    wake.resolve()
    const releases = await Promise.all(requests)
    releases.forEach((release) => release())
    expect(coordinator.snapshot()).toMatchObject({ state: 'active', activeWork: 0 })
  })

  it('gates a request that races the connection-disconnect phase', async () => {
    const { coordinator, resources, advance } = setup()
    const disconnect = deferred()
    vi.mocked(resources.suspend).mockReturnValue(disconnect.promise)
    advance()
    const idle = coordinator.tryIdle()
    await Promise.resolve()
    expect(coordinator.snapshot().state).toBe('suspending')
    let admitted = false
    const request = coordinator.enter().then((release) => {
      admitted = true
      return release
    })
    await Promise.resolve()
    expect(admitted).toBe(false)
    disconnect.resolve()
    await idle
    const release = await request
    expect(resources.resume).toHaveBeenCalledOnce()
    release()
  })

  it('recovers a failed suspension instead of stranding paused workers', async () => {
    const { coordinator, resources, advance } = setup()
    vi.mocked(resources.suspend).mockRejectedValue(new Error('disconnect failed'))
    advance()
    await expect(coordinator.tryIdle()).rejects.toThrow('disconnect failed')
    expect(resources.resume).toHaveBeenCalledOnce()
    expect(coordinator.snapshot().state).toBe('active')
  })

  it('allows another wake after a cold dependency fails, without leaking leases', async () => {
    const { coordinator, resources, advance } = setup()
    advance()
    await coordinator.tryIdle()
    vi.mocked(resources.resume).mockRejectedValueOnce(new Error('database unavailable'))
    await expect(coordinator.enter()).rejects.toThrow('database unavailable')
    expect(coordinator.snapshot()).toMatchObject({ state: 'idle', activeWork: 0 })
    const release = await coordinator.enter()
    release()
    expect(coordinator.snapshot().state).toBe('active')
  })
})
