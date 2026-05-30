import { Injectable, type ExecutionContext } from '@nestjs/common'
import { ThrottlerGuard } from '@nestjs/throttler'

/**
 * Throttler guard that disables rate limiting under `NODE_ENV=test`.
 *
 * The module-level config already raises bucket limits in test mode, but the
 * per-route `@Throttle({ auth: { limit: 10 } })` decorators on the auth
 * controllers override those raised limits. E2E and integration suites share a
 * single source IP and would exhaust the 10/min auth bucket within a handful of
 * logins + socket-token handshakes. Skipping the guard entirely in test mode
 * keeps production throttling untouched while letting suites run deterministically.
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected override shouldSkip(_context: ExecutionContext): Promise<boolean> {
    return Promise.resolve(process.env.NODE_ENV === 'test')
  }
}
