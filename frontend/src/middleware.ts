import { auth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { defaultLocale, localeCookieName, normalizeLocale } from './i18n-config'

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

  // /admin/* requires auth + an admin-tier role. Per-permission gating happens
  // per page (client) and on the backend.
  if (path.startsWith('/admin')) {
    if (!isLoggedIn) {
      const loginUrl = new URL('/login', req.nextUrl.origin)
      loginUrl.searchParams.set('next', path)
      return Response.redirect(loginUrl)
    }
    const role = req.auth?.user?.role
    if (!role || !ADMIN_ROLES.has(role)) {
      return Response.redirect(new URL('/dashboard', req.nextUrl.origin))
    }
  }

  const isProtected = ['/dashboard', '/settings'].some((p) => path.startsWith(p))
  if (isProtected && !isLoggedIn) {
    const loginUrl = new URL('/login', req.nextUrl.origin)
    loginUrl.searchParams.set('next', req.nextUrl.pathname)
    return Response.redirect(loginUrl)
  }

  const response = NextResponse.next()
  if (!normalizeLocale(req.cookies.get(localeCookieName)?.value)) {
    const locale =
      normalizeLocale(req.headers.get('accept-language')?.split(',')[0]) ??
      defaultLocale
    response.cookies.set(localeCookieName, locale, {
      path: '/',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 365,
    })
  }
  return response
})

export const config = {
  // Skip static assets and the auth handler itself. The matcher below is the
  // Next docs' recommended form.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
}
