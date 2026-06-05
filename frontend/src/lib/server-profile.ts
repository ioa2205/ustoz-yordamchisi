import 'server-only'
import type { ProfileResponse } from '@app/zod-schemas/users'
import { api } from './api/client'

/**
 * Server-side profile fetch for route layouts that gate on onboarding status.
 *
 * The shared `api` client only auto-attaches the bearer in the browser (it
 * guards on `typeof window`); in an RSC/layout we pass the session token via
 * the `authorization` header explicitly. Returns `null` on any failure so the
 * caller can fail open (never lock a user out of the app because a gate check
 * couldn't load).
 */
export async function fetchProfileServer(
  accessToken: string,
): Promise<ProfileResponse | null> {
  try {
    const { data, response } = await api.GET('/users/me/profile', {
      headers: { authorization: `Bearer ${accessToken}` },
    })
    if (!response.ok || !data) return null
    // The OpenAPI stub types this endpoint loosely; the backend returns the
    // flat profile object described by the zod schema.
    return data as unknown as ProfileResponse
  } catch {
    return null
  }
}
