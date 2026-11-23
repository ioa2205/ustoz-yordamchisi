import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { defaultLocale, localeCookieName, normalizeLocale } from './i18n-config'
import { isAppPath, routes } from './lib/routes'
import { mapLegacyPath } from './lib/routes/legacy'
import { safeNext } from './lib/safe-next'
import { buildContentSecurityPolicy, securityHeaderName } from './lib/security'

const SIGNED_IN_HINT_COOKIE = 'uy-in'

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
    if (target) {
      const redirectRes = NextResponse.redirect(new URL(target, origin), 307)
      syncSignedInHintCookie(redirectRes, req.cookies, isLoggedIn)
      return secureResponse(redirectRes, csp)
    }
  }

  // 2. Signed-in visitors skip the sign-in and registration pages.
  if (isLoggedIn && (path === '/login' || path === '/register')) {
    const rawDest = safeNext(req.nextUrl.searchParams.get('next'), routes.today())
    const dest =
      rawDest === '/login' ||
      rawDest.startsWith('/login?') ||
      rawDest === '/register' ||
      rawDest.startsWith('/register?')
        ? routes.today()
        : rawDest
    const redirectRes = NextResponse.redirect(new URL(dest, origin))
    syncSignedInHintCookie(redirectRes, req.cookies, true)
    return secureResponse(redirectRes, csp)
  }

  // 3. /admin/* requires auth + an admin-tier role. Per-permission gating happens
  // per page (client) and on the backend.
  if (path.startsWith('/admin')) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/login', origin)
      loginUrl.searchParams.set('next', path)
      const redirectRes = NextResponse.redirect(loginUrl)
      syncSignedInHintCookie(redirectRes, req.cookies, false)
      return secureResponse(redirectRes, csp)
    }
    const role = req.auth?.user?.role
    if (!role || !ADMIN_ROLES.has(role)) {
      const redirectRes = NextResponse.redirect(new URL(routes.today(), origin))
      syncSignedInHintCookie(redirectRes, req.cookies, true)
      return secureResponse(redirectRes, csp)
    }
  }

  // 4. The app and onboarding need a session; keep the whole target in ?next=.
  const isProtected =
    isAppPath(path) || path === '/onboarding' || path.startsWith('/onboarding/')
  if (isProtected && !isLoggedIn) {
    const loginUrl = new URL('/login', origin)
    loginUrl.searchParams.set('next', path + search)
    const redirectRes = NextResponse.redirect(loginUrl)
    syncSignedInHintCookie(redirectRes, req.cookies, false)
    return secureResponse(redirectRes, csp)
  }

  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)
  requestHeaders.set('x-pathname', path + search)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
  syncSignedInHintCookie(response, req.cookies, isLoggedIn)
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

function syncSignedInHintCookie(
  response: NextResponse,
  cookies: { get(name: string): { value: string } | undefined; has(name: string): boolean },
  isLoggedIn: boolean,
): void {
  const secure = process.env.NODE_ENV === 'production'
  if (isLoggedIn) {
    if (cookies.get(SIGNED_IN_HINT_COOKIE)?.value !== '1') {
      response.cookies.set(SIGNED_IN_HINT_COOKIE, '1', {
        path: '/',
        sameSite: 'lax',
        secure,
        httpOnly: false,
        maxAge: 60 * 60 * 24 * 30,
      })
    }
  } else if (cookies.has(SIGNED_IN_HINT_COOKIE)) {
    response.cookies.set(SIGNED_IN_HINT_COOKIE, '', {
      path: '/',
      sameSite: 'lax',
      secure,
      httpOnly: false,
      maxAge: 0,
    })
  }
}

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
