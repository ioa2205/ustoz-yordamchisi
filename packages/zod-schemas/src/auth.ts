import { z } from 'zod'
import { passwordRule } from './common/password.js'

const E164 = /^\+[1-9]\d{6,14}$/

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: passwordRule,
  fullName: z.string().trim().min(1).max(120),
})
export type RegisterInput = z.infer<typeof registerSchema>

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(128),
})
export type LoginInput = z.infer<typeof loginSchema>

export const refreshSchema = z.object({
  // For mobile body-based refresh only; web reads from cookie.
  refreshToken: z.string().min(1).optional(),
})
export type RefreshInput = z.infer<typeof refreshSchema>

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
})
export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestSchema>

export const passwordResetSchema = z.object({
  token: z.string().min(1),
  password: passwordRule,
})
export type PasswordResetInput = z.infer<typeof passwordResetSchema>

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordRule,
})
export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>

export const phoneSendCodeSchema = z.object({
  phoneE164: z.string().regex(E164, { message: 'Phone must be in E.164 format' }),
})
export type PhoneSendCodeInput = z.infer<typeof phoneSendCodeSchema>

export const phoneVerifySchema = z.object({
  phoneE164: z.string().regex(E164, { message: 'Phone must be in E.164 format' }),
  code: z.string().regex(/^\d{6}$/, { message: 'Code must be 6 digits' }),
})
export type PhoneVerifyInput = z.infer<typeof phoneVerifySchema>

export const mobileLoginSchema = z.union([
  z.object({
    email: z.string().trim().toLowerCase().email().max(255),
    password: z.string().min(1).max(128),
  }),
  z.object({
    googleIdToken: z.string().min(1),
  }),
])
export type MobileLoginInput = z.infer<typeof mobileLoginSchema>

export const mobileRefreshSchema = z.object({
  refreshToken: z.string().min(1),
})
export type MobileRefreshInput = z.infer<typeof mobileRefreshSchema>

export const mobileLogoutSchema = z.object({
  refreshToken: z.string().min(1),
})
export type MobileLogoutInput = z.infer<typeof mobileLogoutSchema>
