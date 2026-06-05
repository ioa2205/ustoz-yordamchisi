import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import type { EnvService } from '../../config/env.service.js'

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60

export async function registerHttpSecurity(
  app: NestFastifyApplication,
  env: EnvService,
): Promise<void> {
  await app.register(helmet as never, {
    contentSecurityPolicy: {
      useDefaults: false,
      reportOnly: env.get('CSP_REPORT_ONLY'),
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: compactSources(["'self'", 'data:', 'blob:', env.get('R2_PUBLIC_BASE_URL')]),
        connectSrc: compactSources([
          "'self'",
          'wss:',
          env.get('BACKEND_PUBLIC_URL'),
          env.get('AI_SERVICE_URL'),
        ]),
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin' },
    strictTransportSecurity: {
      maxAge: ONE_YEAR_SECONDS,
      includeSubDomains: true,
      preload: true,
    },
    noSniff: true,
    frameguard: { action: 'deny' },
    permittedCrossDomainPolicies: { permittedPolicies: 'none' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  } as never)

  await app.register(cors as never, {
    origin: env.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    exposedHeaders: ['x-request-id'],
  })
}

function compactSources(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))]
}
