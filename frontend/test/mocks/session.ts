import { vi } from 'vitest'

/**
 * Reusable Auth.js (next-auth) session double.
 *
 * The shape matches the app's augmented `Session` (`lib/auth.ts`):
 * `{ accessToken, accessTokenExpiresAt, user: { id, role, name, fullName } }`.
 */
export interface TestSession {
  accessToken: string
  accessTokenExpiresAt: number
  user: { id: string; role: string; name: string; fullName: string; email: string }
}

export function makeSession(overrides: Partial<TestSession> = {}): TestSession {
  return {
    accessToken: 'test-access-token',
    accessTokenExpiresAt: 4_102_444_800_000, // year 2100 — never "expired" under test
    ...overrides,
    user: {
      id: 'user-test-1',
      role: 'TEACHER',
      name: 'Test Teacher',
      fullName: 'Test Teacher',
      email: 'teacher@test.local',
      ...overrides.user,
    },
  }
}

export const TEST_SESSION: TestSession = makeSession()

/**
 * Module shape for `vi.mock('next-auth/react', ...)`. Because Vitest hoists
 * `vi.mock`, wrap the call in `vi.hoisted` when you need to reference this:
 *
 * ```ts
 * const auth = vi.hoisted(() => require('../mocks/session').nextAuthReactModule())
 * vi.mock('next-auth/react', () => auth.module)
 * // later: auth.getSession.mockResolvedValue(makeSession({ user: { role: 'ADMIN' } }))
 * ```
 */
export function nextAuthReactModule(session: TestSession | null = TEST_SESSION) {
  const getSession = vi.fn().mockResolvedValue(session)
  const useSession = vi.fn().mockReturnValue({
    data: session,
    status: session ? 'authenticated' : 'unauthenticated',
    update: vi.fn(),
  })
  return {
    getSession,
    useSession,
    signIn: vi.fn(),
    signOut: vi.fn(),
    module: { getSession, useSession, signIn: vi.fn(), signOut: vi.fn(), SessionProvider: ({ children }: { children: unknown }) => children },
  }
}
