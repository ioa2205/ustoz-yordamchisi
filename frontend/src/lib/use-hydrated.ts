import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * `false` on the server and through hydration, `true` from the first client
 * render after it. Gate anything read from browser-only state (localStorage,
 * `matchMedia`) behind this so the markup React hydrates matches the HTML the
 * server sent — and without the extra paint a `useEffect` flag costs.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
