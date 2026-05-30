import { z } from 'zod'

const COMMON_BLOCKLIST = new Set([
  'password',
  'password1',
  'password123',
  'qwerty',
  'qwerty123',
  'iloveyou',
  '12345678',
  '123456789',
  '1234567890',
  'letmein',
  'admin',
  'welcome',
  'monkey',
  'dragon',
  'changeme',
  'samsung',
  'apple',
])

// Mirrors legacy backend/routers/auth.py:60-90 (12+ chars; lower, upper, digit,
// special; small blocklist).
export const passwordRule = z
  .string()
  .min(12, { message: 'Password must be at least 12 characters' })
  .max(128, { message: 'Password must be at most 128 characters' })
  .refine((v) => /[a-z]/.test(v), {
    message: 'Password must contain at least one lowercase letter',
  })
  .refine((v) => /[A-Z]/.test(v), {
    message: 'Password must contain at least one uppercase letter',
  })
  .refine((v) => /[0-9]/.test(v), {
    message: 'Password must contain at least one digit',
  })
  .refine((v) => /[^A-Za-z0-9]/.test(v), {
    message: 'Password must contain at least one special character',
  })
  .refine((v) => !COMMON_BLOCKLIST.has(v.toLowerCase()), {
    message: 'Password is too common',
  })
