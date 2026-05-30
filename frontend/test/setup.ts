import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setupServer } from 'msw/node'

if (typeof globalThis.performance === 'undefined') {
  // jsdom 25 ships performance but older runners do not — guard so the
  // client-side telemetry middleware doesn't crash under test.
  Object.defineProperty(globalThis, 'performance', {
    value: { now: () => Date.now() },
  })
}

/**
 * Shared MSW server for component/hook tests.
 *
 * It starts with NO default handlers and `onUnhandledRequest: 'bypass'`, so it
 * is invisible to the existing specs that mock `globalThis.fetch` directly. A
 * test opts in by registering handlers for its run:
 *
 * ```ts
 * import { server } from '../setup'
 * import { http, HttpResponse } from 'msw'
 * server.use(http.get('/api/v1/classrooms', () => HttpResponse.json({ items: [] })))
 * ```
 *
 * `afterEach` resets handlers so a test never leaks request mocks into the next.
 */
export const server = setupServer()

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

export { http, HttpResponse } from 'msw'
