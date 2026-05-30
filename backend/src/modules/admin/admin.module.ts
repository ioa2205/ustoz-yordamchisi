import {
  type DynamicModule,
  Logger,
  Module,
  type OnModuleInit,
  type Provider,
} from '@nestjs/common'
import { APP_INTERCEPTOR, DiscoveryModule, DiscoveryService, MetadataScanner } from '@nestjs/core'
import { AUDIT_ACTION_KEY } from '../../common/decorators/audit-action.decorator.js'
import { NO_AUDIT_KEY } from '../../common/decorators/no-audit.decorator.js'
import { AuditInterceptor } from '../../common/interceptors/audit.interceptor.js'
import { RbacModule } from '../../common/rbac/rbac.module.js'
import { ConfigModule } from '../../config/config.module.js'
import { FilesModule } from '../files/files.module.js'
import { AdminController } from './admin.controller.js'
import { AdminQueueProcessor } from './admin-queue.processor.js'
import { AdminJobRunner } from './jobs/admin-job-runner.service.js'
import { AdminJobsScheduler } from './jobs/admin-jobs.scheduler.js'
import { AuditService } from './services/audit.service.js'
import { AdminUsersModule } from './users/users.module.js'
import { ImpersonationModule } from './impersonation/impersonation.module.js'
import { AdminAuditModule } from './audit/audit.module.js'
import { AdminPermissionsModule } from './permissions/permissions.module.js'
import { AdminFlagsModule } from './flags/flags.module.js'
import { AdminSupportModule } from './support/support.module.js'
import { AdminContentModule } from './content/content.module.js'
import { AdminOpsModule } from './ops/ops.module.js'
import { AdminDashboardModule } from './dashboard/dashboard.module.js'
import { AdminAiModule } from './ai/ai-ops.module.js'
import { AdminGdprModule } from './gdpr/gdpr.module.js'
import { AdminExportsModule } from './exports/exports.module.js'
import { AdminRealtimeModule } from './realtime/admin-realtime.module.js'

// Nest's route-metadata keys. The `@nestjs/common` package does not expose its
// `constants` subpath under ESM `exports`, so these are inlined — the values
// (`'path'` / `'method'`) are stable Nest internals set by every HTTP-verb
// decorator on a route-handler method.
const PATH_METADATA = 'path'
const METHOD_METADATA = 'method'

export interface AdminModuleOptions {
  /** When true, register the admin BullMQ processor(s) (worker mode). */
  enableProcessors: boolean
}

/**
 * Admin backend — every endpoint under `/api/v1/admin/*`.
 *
 * Dynamic (`forRoot`) so the admin BullMQ processor is only spun up in worker
 * mode, mirroring `JobsModule`. The `AuditInterceptor` is registered as an
 * `APP_INTERCEPTOR` — global in scope but inert for any handler without
 * `@AuditAction`. `PermissionGuard` / `DenyDuringImpersonationGuard` are
 * already global `APP_GUARD`s from earlier phases.
 *
 * `onModuleInit` runs a defense-in-depth check: every admin route must declare
 * `@AuditAction(...)` or `@NoAudit('reason')`, or the process refuses to boot.
 */
@Module({})
export class AdminModule implements OnModuleInit {
  private readonly logger = new Logger(AdminModule.name)

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
  ) {}

  static forRoot(options: AdminModuleOptions): DynamicModule {
    const processors: Provider[] = options.enableProcessors ? [AdminQueueProcessor] : []
    return {
      module: AdminModule,
      imports: [
        DiscoveryModule,
        ConfigModule,
        FilesModule,
        RbacModule,
        AdminUsersModule,
        ImpersonationModule,
        AdminAuditModule,
        AdminPermissionsModule,
        AdminFlagsModule,
        AdminSupportModule,
        AdminContentModule,
        AdminOpsModule,
        AdminDashboardModule,
        AdminAiModule,
        AdminGdprModule,
        AdminExportsModule,
        AdminRealtimeModule,
      ],
      controllers: [AdminController],
      providers: [
        AuditService,
        AdminJobRunner,
        AdminJobsScheduler,
        { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
        ...processors,
      ],
      exports: [AuditService],
    }
  }

  /**
   * Fails fatally at startup if any controller method registered under
   * `admin/*` lacks both `@AuditAction(...)` and `@NoAudit(...)`.
   */
  onModuleInit(): void {
    const violations: string[] = []

    for (const wrapper of this.discovery.getControllers()) {
      const { instance, metatype } = wrapper
      if (!instance || typeof metatype !== 'function') continue

      const rawPath: unknown = Reflect.getMetadata(PATH_METADATA, metatype)
      const paths = Array.isArray(rawPath) ? rawPath : [rawPath]
      const isAdmin = paths.some(
        (p) => typeof p === 'string' && p.replace(/^\//, '').startsWith('admin'),
      )
      if (!isAdmin) continue

      const prototype = Object.getPrototypeOf(instance) as object
      for (const methodName of this.scanner.getAllMethodNames(prototype)) {
        const handler = (prototype as Record<string, unknown>)[methodName]
        if (typeof handler !== 'function') continue
        if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue

        const hasAction = Reflect.getMetadata(AUDIT_ACTION_KEY, handler) !== undefined
        const hasNoAudit = Reflect.getMetadata(NO_AUDIT_KEY, handler) !== undefined
        if (!hasAction && !hasNoAudit) {
          violations.push(`${metatype.name}.${methodName}()`)
        }
      }
    }

    if (violations.length > 0) {
      const message =
        `[admin] FATAL: ${violations.length} admin route(s) declare neither ` +
        `@AuditAction() nor @NoAudit():\n` +
        violations.map((v) => `  - ${v}`).join('\n')
      this.logger.error(message)
      throw new Error(message)
    }

    this.logger.log('admin audit-coverage check passed')
  }
}
