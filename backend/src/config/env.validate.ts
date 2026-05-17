import { envSchema, type Env } from './env.schema.js'

export class EnvValidationError extends Error {
  readonly issues: ReadonlyArray<{ path: string; message: string }>
  constructor(issues: Array<{ path: string; message: string }>) {
    super(
      `Invalid environment configuration:\n${issues
        .map((i) => `  - ${i.path || '(root)'}: ${i.message}`)
        .join('\n')}`,
    )
    this.name = 'EnvValidationError'
    this.issues = issues
  }
}

export const validateEnv = (config: Record<string, unknown>): Env => {
  const parsed = envSchema.safeParse(config)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    }))
    throw new EnvValidationError(issues)
  }
  return parsed.data
}
