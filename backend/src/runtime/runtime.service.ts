import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common'
import { EnvService } from '../config/env.service.js'
import { IdleCoordinator, type IdleResources } from './idle-coordinator.js'

@Injectable()
export class RuntimeService implements OnModuleDestroy {
  private readonly logger = new Logger(RuntimeService.name)
  private coordinator?: IdleCoordinator
  private timer?: NodeJS.Timeout

  constructor(private readonly env: EnvService) {}

  get enabled(): boolean {
    return this.env.get('IDLE_MODE_ENABLED')
  }

  initialize(resources: IdleResources): void {
    this.coordinator = new IdleCoordinator(
      resources,
      this.enabled,
      this.env.get('IDLE_TIMEOUT_MS'),
      Date.now,
      (state) => this.logger.log({ event: 'runtime.idle', state }),
    )
    if (!this.enabled) return
    this.timer = setInterval(() => {
      void this.coordinator?.tryIdle().catch((error: unknown) => {
        this.logger.error({
          event: 'runtime.idle_failed',
          error: error instanceof Error ? error.message : String(error),
        })
      })
    }, 1_000)
    this.timer.unref()
  }

  config() {
    return {
      idleModeEnabled: this.enabled,
      idleTimeoutMs: this.env.get('IDLE_TIMEOUT_MS'),
      state: this.coordinator?.snapshot().state ?? (this.enabled ? 'active' : 'disabled'),
    }
  }

  enter(): Promise<() => void> {
    return this.coordinator?.enter() ?? Promise.resolve(() => undefined)
  }

  async run<T>(work: () => Promise<T>): Promise<T> {
    const release = await this.enter()
    try {
      return await work()
    } finally {
      release()
    }
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer)
  }
}
