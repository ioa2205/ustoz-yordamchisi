import type { PreferencesResponse, ProfileResponse } from '@app/zod-schemas/users'

const updatedAt = '2026-11-23T08:30:00.000Z'

export const SETTINGS_EMAIL = 'madina.karimova@example.com'
export const SETTINGS_PROFILE: ProfileResponse = {
  userId: 'teacher-madina',
  fullName: 'Madina Karimova',
  avatarUrl: null,
  schoolName: 'Toshkent 21-maktab',
  subject: 'Matematika',
  experienceYears: 12,
  bio: '7–9-sinflarga algebra va geometriyadan dars beraman.',
  uiLocale: 'UZ',
  theme: 'SYSTEM',
  accentColor: null,
  onboardingCompletedAt: updatedAt,
  updatedAt,
}

export const SETTINGS_PREFERENCES: PreferencesResponse = {
  userId: SETTINGS_PROFILE.userId,
  emailNotifications: { securityAlerts: true, weeklyDigest: true, productUpdates: false },
  pushNotifications: { reminders: true, classroomActivity: false },
  classScribeConsent: false,
  classScribeConsentAt: null,
  updatedAt,
}
