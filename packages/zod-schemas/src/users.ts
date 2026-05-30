import { z } from 'zod'

export const LOCALES = ['EN', 'UZ', 'RU'] as const
export const THEMES = ['LIGHT', 'DARK', 'SYSTEM'] as const
export const INTEGRATION_PROVIDERS = [
  'GOOGLE_CALENDAR',
  'GOOGLE_DRIVE',
  'EMAKTAB',
] as const

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}){1,2}$/

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120).optional(),
    avatarUrl: z.string().trim().url().max(2048).nullable().optional(),
    bio: z.string().trim().max(1000).nullable().optional(),
    subject: z.string().trim().max(120).nullable().optional(),
    schoolName: z.string().trim().max(200).nullable().optional(),
    experienceYears: z.number().int().min(0).max(80).nullable().optional(),
    uiLocale: z.enum(LOCALES).optional(),
    theme: z.enum(THEMES).optional(),
    accentColor: z
      .string()
      .regex(HEX_COLOR, { message: 'accentColor must be a hex color' })
      .nullable()
      .optional(),
  })
  .strict()
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>

export const emailNotificationsSchema = z
  .object({
    productUpdates: z.boolean().optional(),
    weeklyDigest: z.boolean().optional(),
    securityAlerts: z.boolean().optional(),
    classroomActivity: z.boolean().optional(),
  })
  .strict()
export type EmailNotifications = z.infer<typeof emailNotificationsSchema>

export const pushNotificationsSchema = z
  .object({
    classroomActivity: z.boolean().optional(),
    reminders: z.boolean().optional(),
    mentions: z.boolean().optional(),
  })
  .strict()
export type PushNotifications = z.infer<typeof pushNotificationsSchema>

export const updatePreferencesSchema = z
  .object({
    emailNotifications: emailNotificationsSchema.optional(),
    pushNotifications: pushNotificationsSchema.optional(),
    classScribeConsent: z.boolean().optional(),
  })
  .strict()
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>

export const profileResponseSchema = z.object({
  userId: z.string(),
  fullName: z.string(),
  avatarUrl: z.string().nullable(),
  bio: z.string().nullable(),
  subject: z.string().nullable(),
  schoolName: z.string().nullable(),
  experienceYears: z.number().int().nullable(),
  uiLocale: z.enum(LOCALES),
  theme: z.enum(THEMES),
  accentColor: z.string().nullable(),
  onboardingCompletedAt: z.string().nullable(),
  updatedAt: z.string(),
})
export type ProfileResponse = z.infer<typeof profileResponseSchema>

export const preferencesResponseSchema = z.object({
  userId: z.string(),
  emailNotifications: emailNotificationsSchema.passthrough(),
  pushNotifications: pushNotificationsSchema.passthrough(),
  classScribeConsent: z.boolean(),
  classScribeConsentAt: z.string().nullable(),
  updatedAt: z.string(),
})
export type PreferencesResponse = z.infer<typeof preferencesResponseSchema>

export const integrationResponseSchema = z.object({
  id: z.string(),
  provider: z.enum(INTEGRATION_PROVIDERS),
  externalId: z.string().nullable(),
  isConnected: z.boolean(),
  lastSyncAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type IntegrationResponse = z.infer<typeof integrationResponseSchema>

export const integrationsListResponseSchema = z.object({
  integrations: z.array(integrationResponseSchema),
})
export type IntegrationsListResponse = z.infer<typeof integrationsListResponseSchema>
