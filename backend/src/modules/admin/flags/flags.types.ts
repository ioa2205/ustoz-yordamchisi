/** A feature flag as returned by the admin flag API. */
export interface AdminFeatureFlag {
  key: string
  enabled: boolean
  rolloutPercent: number
  rolloutCohort: unknown
  killSwitch: boolean
  description: string
  updatedById: string | null
  updatedAt: string
  createdAt: string
}
