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

export const emailVerifySchema = z.object({
  token: z.string().min(1).max(200),
})
export type EmailVerifyInput = z.infer<typeof emailVerifySchema>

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

// ─── Passwordless phone (OTP) sign-up / sign-in ────────────────────────────
// `start` sends a one-time code over SMS; `complete` exchanges the code for a
// session. A `fullName` is required only when the phone has no account yet
// (first-time registration); for an existing user it is ignored.
export const phoneStartSchema = z.object({
  phoneE164: z.string().regex(E164, { message: 'Phone must be in E.164 format' }),
})
export type PhoneStartInput = z.infer<typeof phoneStartSchema>

export const phoneCompleteSchema = z.object({
  phoneE164: z.string().regex(E164, { message: 'Phone must be in E.164 format' }),
  code: z.string().regex(/^\d{6}$/, { message: 'Code must be 6 digits' }),
  fullName: z.string().trim().min(1).max(120).optional(),
})
export type PhoneCompleteInput = z.infer<typeof phoneCompleteSchema>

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

// Web Google sign-in: Auth.js (NextAuth) runs the Google OAuth flow on the
// Next.js side, then posts the resulting Google ID token here to exchange it
// for a backend session. Mobile uses `mobileLoginSchema`'s googleIdToken arm.
export const googleTokenSchema = z.object({
  idToken: z.string().min(1),
})
export type GoogleTokenInput = z.infer<typeof googleTokenSchema>

export const mobileRefreshSchema = z.object({
  refreshToken: z.string().min(1),
})
export type MobileRefreshInput = z.infer<typeof mobileRefreshSchema>

export const mobileLogoutSchema = z.object({
  refreshToken: z.string().min(1),
})
export type MobileLogoutInput = z.infer<typeof mobileLogoutSchema>
