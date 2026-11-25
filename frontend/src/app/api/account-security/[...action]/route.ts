import { env } from '@/lib/env'

function forwardResponse(response: Response) {
  const headers = new Headers({ 'cache-control': 'no-store' })
  const contentType = response.headers.get('content-type')
  const requestId = response.headers.get('x-request-id')
  if (contentType) headers.set('content-type', contentType)
  if (requestId) headers.set('x-request-id', requestId)
  return new Response(response.body, { status: response.status, headers })
}

function unavailable() {
  return Response.json(
    { error: { code: 'SERVICE_UNAVAILABLE', message: 'Account security is unavailable.' } },
    { status: 503 },
  )
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string[] }> },
) {
  const { action } = await params
  const path = '/' + action.join('/')
  if (path !== '/auth/password/change' && path !== '/auth/logout/all') {
    return new Response(null, { status: 404 })
  }

  const authorization = request.headers.get('authorization')
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) {
    return Response.json(
      { error: { code: 'UNAUTHORIZED', message: 'Sign in to manage account security.' } },
      { status: 401 },
    )
  }

  try {
    const base = env.serverApiBaseUrl()
    const csrf = await fetch(base + '/auth/csrf', {
      headers: { authorization },
      cache: 'no-store',
      redirect: 'error',
    })
    if (!csrf.ok) return forwardResponse(csrf)

    // The backend issues the cookie for the bearer presented on this request.
    const cookie = csrf.headers.getSetCookie().find((value) => value.startsWith('ta_csrf='))
    const token = cookie?.match(/^ta_csrf=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1]
    if (!token) return unavailable()

    const headers = new Headers({
      authorization,
      cookie: 'ta_csrf=' + token,
      'x-csrf-token': token,
    })
    const requestId = request.headers.get('x-request-id')
    if (requestId) headers.set('x-request-id', requestId)
    const isPasswordChange = path === '/auth/password/change'
    if (isPasswordChange) headers.set('content-type', 'application/json')

    const response = await fetch(base + path, {
      method: 'POST',
      headers,
      ...(isPasswordChange ? { body: await request.text() } : {}),
      cache: 'no-store',
      redirect: 'error',
    })
    return forwardResponse(response)
  } catch {
    return unavailable()
  }
}
