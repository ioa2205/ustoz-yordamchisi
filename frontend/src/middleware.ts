import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { defaultLocale, localeCookieName, normalizeLocale } from './i18n-config'
import { isAppPath, routes } from './lib/routes'
import { mapLegacyPath } from './lib/routes/legacy'
import { buildContentSecurityPolicy, securityHeaderName } from './lib/security'

// Admin-tier roles allowed under /admin/*. Inlined (not imported) to keep the
// edge middleware bundle minimal; mirrors ADMIN_ROLES in features/admin/api/types.
const ADMIN_ROLES = new Set([
  'SUPPORT',
  'OPS',
  'PRODUCT_VIEWER',
  'SECURITY',
  'ADMIN',
  'SUPERADMIN',
])

export default auth((req) => {
  // A session whose refresh failed counts as signed out everywhere (no login <-> app loop, P-18).
  const isLoggedIn = !!req.auth && req.auth.error !== 'RefreshFailed'
  const { pathname: path, search, origin } = req.nextUrl
  const nonce = btoa(crypto.randomUUID())
  const csp = buildContentSecurityPolicy(nonce)

  // 1. Old URLs -> new URLs. 307 is not cached, so the map can change later.
  if (req.method === 'GET' || req.method === 'HEAD') {
    const target = mapLegacyPath(path, req.nextUrl.searchParams)
    if (target) return secureResponse(NextResponse.redirect(new URL(target, origin), 307), csp)
  }

  // 2. /admin/* requires auth + an admin-tier role. Per-permission gating happens
  // per page (client) and on the backend.
  if (path.startsWith('/admin')) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/login', origin)
      loginUrl.searchParams.set('next', path)
      return secureResponse(NextResponse.redirect(loginUrl), csp)
    }
    const role = req.auth?.user?.role
    if (!role || !ADMIN_ROLES.has(role)) {
      return secureResponse(NextResponse.redirect(new URL(routes.today(), origin)), csp)
    }
  }

  // 3. The app and onboarding need a session; keep the whole target in ?next=.
  const isProtected =
    isAppPath(path) || path === '/onboarding' || path.startsWith('/onboarding/')
  if (isProtected && !isLoggedIn) {
    const loginUrl = new URL('/login', origin)
    loginUrl.searchParams.set('next', path + search)
    return secureResponse(NextResponse.redirect(loginUrl), csp)
  }

  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)
  requestHeaders.set('x-pathname', path + search)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  if (isAppPath(path)) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  if (!normalizeLocale(req.cookies.get(localeCookieName)?.value)) {
    const locale =
      normalizeLocale(req.headers.get('accept-language')?.split(',')[0]) ??
      defaultLocale
    response.cookies.set(localeCookieName, locale, {
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 365,
    })
  }
  return secureResponse(response, csp)
})

function secureResponse<T extends Response>(response: T, csp: string): T {
  response.headers.set(securityHeaderName(), csp)
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  return response
}

export const config = {
  // Skip static assets and the auth handler itself. The matcher below is the
  // Next docs' recommended form.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
