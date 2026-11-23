import { env } from './env'

/** Retry a read before sending a one-time refresh token. Railway can return
 * 502 on its first wake request; token rotations and other writes are not replayed. */
export async function wakeBackend(): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const response = await fetch(`${env.serverApiBaseUrl()}/health/ready`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5_000),
      })
      if (response.ok) return
      if (![502, 503, 504].includes(response.status))
        throw new Error(`backend_unavailable_${response.status}`)
    } catch (error) {
      if (attempt === 4) throw error
    }
    if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt))
  }
  throw new Error('backend_cold_wake_timeout')
}
