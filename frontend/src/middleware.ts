import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { defaultLocale, localeCookieName, normalizeLocale } from './i18n-config'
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
  const isLoggedIn = !!req.auth
  const path = req.nextUrl.pathname
  const nonce = btoa(crypto.randomUUID())
  const csp = buildContentSecurityPolicy(nonce)

  // /admin/* requires auth + an admin-tier role. Per-permission gating happens
  // per page (client) and on the backend.
  if (path.startsWith('/admin')) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/login', req.nextUrl.origin)
      loginUrl.searchParams.set('next', path)
      return secureResponse(NextResponse.redirect(loginUrl), csp)
    }
    const role = req.auth?.user?.role
    if (!role || !ADMIN_ROLES.has(role)) {
      return secureResponse(NextResponse.redirect(new URL('/dashboard', req.nextUrl.origin)), csp)
    }
  }

  const isProtected = ['/dashboard', '/settings', '/onboarding'].some((p) =>
    path.startsWith(p),
  )
  if (isProtected && !isLoggedIn) {
    const loginUrl = new URL('/login', req.nextUrl.origin)
    loginUrl.searchParams.set('next', req.nextUrl.pathname)
    return secureResponse(NextResponse.redirect(loginUrl), csp)
  }

  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)
  const response = NextResponse.next({ request: { headers: requestHeaders } })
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
