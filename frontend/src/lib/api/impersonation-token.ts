/**
 * Tab-scoped impersonation context.
 *
 * While an admin impersonates a user, every API request must carry the
 * short-lived impersonation bearer instead of the admin's own token. We keep
 * that token (and the display context for the banner) in module memory, mirrored
 * to `sessionStorage` so the persistent banner genuinely *spans the public app*:
 * it survives client navigations AND full page reloads within the same tab.
 *
 * We deliberately use `sessionStorage`, never `localStorage` or a cookie:
 *  - it is scoped to the tab and cleared when the tab closes, so an abandoned
 *    impersonation cannot linger across browser sessions;
 *  - the admin's real token stays untouched inside the encrypted Auth.js cookie,
 *    so ending impersonation (or closing the tab) restores the admin cleanly.
 *
 * The shared API client (`./client`) reads `getImpersonationToken()` in its auth
 * middleware; the admin impersonation UI writes via `setImpersonation()`.
 */
export interface ImpersonationContext {
  token: string
  sessionId: string
  expiresAt: string
  startedAt: string
  target: { id: string; email: string; fullName: string }
}

const STORAGE_KEY = 'admin.impersonation'

function readStorage(): ImpersonationContext | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ImpersonationContext
    // Expired token → treat as absent (and tidy up).
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

// Hydrate synchronously from sessionStorage so a reload mid-impersonation keeps
// the banner and the bearer. `useSyncExternalStore` reconciles the null server
// snapshot with this client value without a hydration error.
let current: ImpersonationContext | null = readStorage()
type Listener = (ctx: ImpersonationContext | null) => void
const listeners = new Set<Listener>()

export function getImpersonation(): ImpersonationContext | null {
  return current
}

export function getImpersonationToken(): string | null {
  return current?.token ?? null
}

export function setImpersonation(ctx: ImpersonationContext | null): void {
  current = ctx
  if (typeof window !== 'undefined') {
    try {
      if (ctx) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(ctx))
      else window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage unavailable (private mode quotas, etc.) — fall back to the
      // in-memory value, which still works until the next full reload.
    }
  }
  for (const l of listeners) l(current)
}

export function subscribeImpersonation(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
