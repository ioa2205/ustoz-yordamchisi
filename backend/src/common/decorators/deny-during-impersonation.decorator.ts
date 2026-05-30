import { SetMetadata } from '@nestjs/common'

export const DENY_DURING_IMPERSONATION_KEY = 'denyDuringImpersonation'

export const DenyDuringImpersonation = (): MethodDecorator & ClassDecorator =>
  SetMetadata(DENY_DURING_IMPERSONATION_KEY, true)
