import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ConfigModule } from '../../config/config.module.js'
import { EnvService } from '../../config/env.service.js'
import { PrismaModule } from '../../prisma/prisma.module.js'
import { RedisModule } from '../../redis/redis.module.js'
import { NotificationsModule } from '../notifications/notifications.module.js'
import { CsrfMiddleware } from '../../common/middleware/csrf.middleware.js'
import { AuthController } from './auth.controller.js'
import { AuthService } from './auth.service.js'
import { MobileAuthController } from './controllers/mobile-auth.controller.js'
import { MobileClientGuard } from './guards/mobile-client.guard.js'
import { GoogleAuthService } from './services/google.service.js'
import { PhoneVerificationService } from './services/phone-verification.service.js'
import { SessionService } from './services/session.service.js'
import { RefreshTokenService } from './services/refresh-token.service.js'
import { UserRepository } from './repositories/user.repository.js'
import { SessionRepository } from './repositories/session.repository.js'
import { RefreshTokenRepository } from './repositories/refresh-token.repository.js'
import { JwtStrategy } from './strategies/jwt.strategy.js'
import { LocalStrategy } from './strategies/local.strategy.js'
import { PasswordHasher } from './utils/password.js'

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    RedisModule,
    NotificationsModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [EnvService],
      useFactory: (env: EnvService) => ({
        secret: env.get('JWT_ACCESS_SECRET'),
        signOptions: {
          expiresIn: env.get('JWT_ACCESS_TTL_SECONDS'),
          issuer: env.get('JWT_ISSUER'),
          audience: env.get('JWT_AUDIENCE'),
        },
      }),
    }),
  ],
  controllers: [AuthController, MobileAuthController],
  providers: [
    AuthService,
    GoogleAuthService,
    PhoneVerificationService,
    SessionService,
    RefreshTokenService,
    UserRepository,
    SessionRepository,
    RefreshTokenRepository,
    PasswordHasher,
    JwtStrategy,
    LocalStrategy,
    MobileClientGuard,
  ],
  exports: [AuthService, SessionService, PasswordHasher],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // CSRF protection applies to cookie-authenticated state-changing routes.
    // Mobile routes (`auth/mobile/*`) carry bearer tokens in headers and have
    // no cookies — they are exempt by design.
    consumer
      .apply(CsrfMiddleware)
      .forRoutes(
        { path: 'auth/refresh', method: RequestMethod.POST },
        { path: 'auth/logout', method: RequestMethod.POST },
        { path: 'auth/logout/all', method: RequestMethod.POST },
        { path: 'auth/password/change', method: RequestMethod.POST },
      )
  }
}
