import { Module } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR, APP_GUARD } from '@nestjs/core'
import { AppThrottlerGuard } from './common/throttler/app-throttler.guard.js'
import { ConfigModule } from './config/config.module.js'
import { PrismaModule } from './prisma/prisma.module.js'
import { RedisModule } from './redis/redis.module.js'
import { AppThrottlerModule } from './common/throttler/throttler.module.config.js'
import { RbacModule } from './common/rbac/rbac.module.js'
import { HealthModule } from './modules/health/health.module.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { UsersModule } from './modules/users/users.module.js'
import { AiGatewayModule } from './modules/ai-gateway/ai-gateway.module.js'
import { JobsModule } from './modules/jobs/jobs.module.js'
import { FilesModule } from './modules/files/files.module.js'
import { ExportsModule } from './modules/exports/exports.module.js'
import { NotificationsModule } from './modules/notifications/notifications.module.js'
import { LessonsModule } from './modules/lessons/lessons.module.js'
import { ResourcesModule } from './modules/resources/resources.module.js'
import { PresentationsModule } from './modules/presentations/presentations.module.js'
import { QuizzesModule } from './modules/quizzes/quizzes.module.js'
import { SyllabusModule } from './modules/syllabus/syllabus.module.js'
import { LibraryModule } from './modules/library/library.module.js'
import { ClassroomsModule } from './modules/classrooms/classrooms.module.js'
import { StudentsModule } from './modules/students/students.module.js'
import { GradesModule } from './modules/grades/grades.module.js'
import { AttendanceModule } from './modules/attendance/attendance.module.js'
import { InterventionsModule } from './modules/interventions/interventions.module.js'
import { ClassScribeModule } from './modules/class-scribe/class-scribe.module.js'
import { CalendarModule } from './modules/calendar/calendar.module.js'
import { IntegrationsModule } from './modules/integrations/integrations.module.js'
import { RealtimeModule } from './modules/realtime/realtime.module.js'
import { ContactModule } from './modules/contact/contact.module.js'
import { AdminModule } from './modules/admin/admin.module.js'
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js'
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js'
import { TenantScopeInterceptor } from './common/interceptors/tenant-scope.interceptor.js'
import { TransformInterceptor } from './common/interceptors/transform.interceptor.js'
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js'
import { PermissionGuard } from './common/guards/permission.guard.js'
import { DenyDuringImpersonationGuard } from './common/guards/deny-during-impersonation.guard.js'
import { RolesGuard } from './common/guards/roles.guard.js'
import { SocketTracingInterceptor } from './observability/socket-tracing.interceptor.js'
import { ObservabilityModule } from './observability/observability.module.js'
import { RuntimeModule } from './runtime/runtime.module.js'
import { RuntimeWorkInterceptor } from './runtime/runtime-work.interceptor.js'

// `WORKER_MODE` is read here pre-validation; the EnvService validates it
// once ConfigModule loads. `on` and `both` both enable processors; `off`
// (the default for the API Fly app) does not.
const workerMode = process.env.WORKER_MODE ?? 'off'
const enableProcessors = workerMode === 'on' || workerMode === 'both'

@Module({
  imports: [
    ConfigModule,
    RuntimeModule,
    PrismaModule,
    RedisModule,
    AppThrottlerModule,
    RbacModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AiGatewayModule,
    JobsModule.forRoot({ enableProcessors }),
    FilesModule,
    ExportsModule,
    NotificationsModule,
    LessonsModule,
    ResourcesModule,
    PresentationsModule,
    QuizzesModule,
    SyllabusModule,
    LibraryModule,
    ClassroomsModule,
    StudentsModule,
    GradesModule,
    AttendanceModule,
    InterventionsModule,
    ClassScribeModule,
    CalendarModule,
    IntegrationsModule,
    RealtimeModule,
    ContactModule,
    AdminModule.forRoot({ enableProcessors }),
    ObservabilityModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: RuntimeWorkInterceptor },
    { provide: APP_INTERCEPTOR, useClass: SocketTracingInterceptor },
    // Phase 3: must run before any handler touches a tenant table. Guards have
    // already populated `req.user`, so the scope is resolvable here.
    { provide: APP_INTERCEPTOR, useClass: TenantScopeInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_GUARD, useClass: AppThrottlerGuard },
    // Order matters: JwtAuthGuard runs first so subsequent guards see `req.user`.
    // Nest invokes APP_GUARD providers in registration order.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_GUARD, useClass: DenyDuringImpersonationGuard },
  ],
})
export class AppModule {}
