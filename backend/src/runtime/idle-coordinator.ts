export interface IdleResources {
  hasClients(): boolean
  /** Stop taking work, and wait for work already running. Keep connections usable. */
  quiesce(): Promise<void>
  suspend(): Promise<void>
  resume(): Promise<void>
}

export type IdleState = 'disabled' | 'active' | 'draining' | 'suspending' | 'idle' | 'waking'

/** One transition at a time. A request arriving during a drain can use the still-open
 * connections immediately; it cancels suspension without waiting for a long AI job. */
export class IdleCoordinator {
  private state: IdleState
  private lastActivity: number
  private generation = 0
  private activeWork = 0
  private transition?: Promise<void>

  constructor(
    private readonly resources: IdleResources,
    readonly enabled: boolean,
    readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
    private readonly changed: (state: IdleState) => void = () => undefined,
  ) {
    this.state = enabled ? 'active' : 'disabled'
    this.lastActivity = now()
  }

  snapshot() {
    return { state: this.state, activeWork: this.activeWork, lastActivity: this.lastActivity }
  }

  async enter(): Promise<() => void> {
    if (!this.enabled) return () => undefined
    this.activeWork += 1
    this.generation += 1
    this.lastActivity = this.now()
    let released = false
    const release = () => {
      if (released) return
      released = true
      this.activeWork -= 1
      this.lastActivity = this.now()
    }
    try {
      await this.wake()
      return release
    } catch (error) {
      release()
      throw error
    }
  }

  async tryIdle(): Promise<void> {
    if (
      this.state !== 'active' ||
      this.activeWork > 0 ||
      this.resources.hasClients() ||
      this.now() - this.lastActivity < this.timeoutMs
    )
      return

    const generation = this.generation
    this.setState('draining')
    this.transition = (async () => {
      try {
        await this.resources.quiesce()
        if (generation !== this.generation || this.activeWork > 0 || this.resources.hasClients()) {
          await this.resources.resume()
          this.setState('active')
          return
        }
        // From here, incoming work waits for suspension and a complete wake.
        this.setState('suspending')
        await this.resources.suspend()
        this.setState('idle')
      } catch (error) {
        // Fail open: a partial suspension must never leave workers quietly paused.
        try {
          await this.resources.resume()
          this.setState('active')
        } catch {
          this.setState('idle')
        }
        this.lastActivity = this.now()
        throw error
      }
    })()
    await this.transition
  }

  private async wake(): Promise<void> {
    if (this.state === 'active' || this.state === 'draining') return
    if (this.state === 'suspending' || this.state === 'waking') {
      await this.transition
      if (this.snapshot().state !== 'idle') return
    }
    this.setState('waking')
    this.transition = (async () => {
      try {
        await this.resources.resume()
        this.lastActivity = this.now()
        this.setState('active')
      } catch (error) {
        // No caller has passed the wake gate yet. Release any connections that
        // did succeed, so a failed cold wake cannot leave retry traffic behind.
        await this.resources.suspend().catch(() => undefined)
        this.setState('idle')
        throw error
      }
    })()
    await this.transition
  }

  private setState(state: IdleState): void {
    this.state = state
    this.changed(state)
  }
}
