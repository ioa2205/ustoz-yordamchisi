import { renderHook } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import {
  ApiError,
  isApiError,
  toApiError,
  humanizeError,
} from '@/lib/api/error'
import {
  getImpersonation,
  getImpersonationToken,
  setImpersonation,
  subscribeImpersonation,
  type ImpersonationContext,
} from '@/lib/api/impersonation-token'
import { applyServerValidationErrors } from '@/lib/query/apply-server-validation'

// `client.ts` calls `toast` (from @app/ui/toast) at runtime; mock it so we can
// assert the toast side-effects of the cache onError handlers.
const toastError = vi.fn()
vi.mock('@app/ui/toast', () => ({
  toast: { error: (...args: unknown[]) => toastError(...args) },
}))

// ---------------------------------------------------------------------------
// lib/api/error.ts
// ---------------------------------------------------------------------------
describe('ApiError', () => {
  it('captures status/code/message and optional details + requestId', () => {
    const err = new ApiError({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'bad',
      details: { issues: [] },
      requestId: 'req-1',
    })
    expect(err).toBeInstanceOf(Error)
    expect(err.name).toBe('ApiError')
    expect(err.message).toBe('bad')
    expect(err.status).toBe(400)
    expect(err.code).toBe('VALIDATION_ERROR')
    expect(err.details).toEqual({ issues: [] })
    expect(err.requestId).toBe('req-1')
  })

  it('omits details/requestId when not provided', () => {
    const err = new ApiError({ status: 500, code: 'X', message: 'm' })
    expect('details' in err && err.details !== undefined).toBe(false)
    expect(err.details).toBeUndefined()
    expect(err.requestId).toBeUndefined()
  })
})

describe('isApiError', () => {
  it('is true only for ApiError instances', () => {
    expect(isApiError(new ApiError({ status: 400, code: 'C', message: 'm' }))).toBe(true)
    expect(isApiError(new Error('plain'))).toBe(false)
    expect(isApiError({ status: 400, code: 'C' })).toBe(false)
    expect(isApiError(null)).toBe(false)
    expect(isApiError(undefined)).toBe(false)
  })
})

describe('toApiError', () => {
  it('maps a backend envelope body, preserving code/message/details/requestId', () => {
    const err = toApiError(422, {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid fields',
        details: { issues: [{ path: ['email'], message: 'required' }] },
        requestId: 'req-42',
      },
    })
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(422)
    expect(err.code).toBe('VALIDATION_ERROR')
    expect(err.message).toBe('Invalid fields')
    expect(err.details).toEqual({ issues: [{ path: ['email'], message: 'required' }] })
    expect(err.requestId).toBe('req-42')
  })

  it('falls back to HTTP_<status> code + generic 4xx message for a non-envelope body', () => {
    const err = toApiError(404, '<html>not found</html>')
    expect(err.code).toBe('HTTP_404')
    expect(err.message).toBe('Request failed (404)')
    expect(err.details).toBeUndefined()
    expect(err.requestId).toBeUndefined()
  })

  it('uses the "Server error" message for 5xx without an envelope', () => {
    const err = toApiError(502, null)
    expect(err.code).toBe('HTTP_502')
    expect(err.message).toBe('Server error')
  })

  it('uses the fallback.requestId when the envelope omits one', () => {
    const err = toApiError(
      400,
      { error: { code: 'BAD', message: 'nope' } },
      { requestId: 'hdr-req' },
    )
    expect(err.requestId).toBe('hdr-req')
  })

  it('prefers the envelope requestId over the fallback', () => {
    const err = toApiError(
      400,
      { error: { code: 'BAD', message: 'nope', requestId: 'env-req' } },
      { requestId: 'hdr-req' },
    )
    expect(err.requestId).toBe('env-req')
  })
})

describe('humanizeError', () => {
  const t = (key: string, fallback?: { fallback: string }) =>
    fallback ? `${key}|${fallback.fallback}` : key

  it('translates a known ApiError code with the message as fallback', () => {
    const err = new ApiError({ status: 403, code: 'FORBIDDEN', message: 'no access' })
    expect(humanizeError(err, t)).toBe('errors.FORBIDDEN|no access')
  })

  it('returns the generic unknown translation for non-ApiError values', () => {
    expect(humanizeError(new Error('boom'), t)).toBe('errors.unknown|Something went wrong')
    expect(humanizeError('boom', t)).toBe('errors.unknown|Something went wrong')
  })
})

// ---------------------------------------------------------------------------
// lib/api/impersonation-token.ts
// ---------------------------------------------------------------------------
describe('impersonation token store', () => {
  const future = () => new Date(Date.now() + 60_000).toISOString()
  const makeCtx = (over: Partial<ImpersonationContext> = {}): ImpersonationContext => ({
    token: 'imp-tok',
    sessionId: 'sess-1',
    expiresAt: future(),
    startedAt: new Date().toISOString(),
    target: { id: 'u1', email: 'u@test.io', fullName: 'User One' },
    ...over,
  })

  beforeEach(() => {
    window.sessionStorage.clear()
    setImpersonation(null)
  })

  it('starts empty (token + context null)', () => {
    expect(getImpersonation()).toBeNull()
    expect(getImpersonationToken()).toBeNull()
  })

  it('setImpersonation stores the context in memory and sessionStorage', () => {
    const ctx = makeCtx()
    setImpersonation(ctx)
    expect(getImpersonation()).toEqual(ctx)
    expect(getImpersonationToken()).toBe('imp-tok')
    expect(JSON.parse(window.sessionStorage.getItem('admin.impersonation')!)).toEqual(ctx)
  })

  it('setImpersonation(null) clears both memory and sessionStorage', () => {
    setImpersonation(makeCtx())
    setImpersonation(null)
    expect(getImpersonation()).toBeNull()
    expect(getImpersonationToken()).toBeNull()
    expect(window.sessionStorage.getItem('admin.impersonation')).toBeNull()
  })

  it('notifies subscribers on change and stops after unsubscribe', () => {
    const listener = vi.fn()
    const unsub = subscribeImpersonation(listener)
    const ctx = makeCtx()
    setImpersonation(ctx)
    expect(listener).toHaveBeenCalledWith(ctx)

    unsub()
    setImpersonation(null)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('treats an already-expired context as absent (getters guard on expiry)', () => {
    vi.useFakeTimers()
    try {
      setImpersonation(makeCtx({ expiresAt: new Date(Date.now() - 1).toISOString() }))
      // The stale bearer must NOT leak out even before the auto-end timer fires.
      expect(getImpersonation()).toBeNull()
      expect(getImpersonationToken()).toBeNull()
    } finally {
      setImpersonation(null)
      vi.useRealTimers()
    }
  })

  it('auto-ends and notifies subscribers when the token expires mid-session', () => {
    vi.useFakeTimers()
    const listener = vi.fn()
    const unsub = subscribeImpersonation(listener)
    try {
      setImpersonation(makeCtx({ expiresAt: new Date(Date.now() + 1000).toISOString() }))
      expect(getImpersonationToken()).toBe('imp-tok')
      listener.mockClear()

      vi.advanceTimersByTime(1000)
      expect(getImpersonation()).toBeNull()
      expect(getImpersonationToken()).toBeNull()
      expect(listener).toHaveBeenCalledWith(null)
    } finally {
      unsub()
      setImpersonation(null)
      vi.useRealTimers()
    }
  })
})

// ---------------------------------------------------------------------------
// lib/query/apply-server-validation.ts
// ---------------------------------------------------------------------------
type FormShape = { email: string; password: string }

function renderForm() {
  const { result } = renderHook(() =>
    useForm<FormShape>({ defaultValues: { email: '', password: '' } }),
  )
  return result
}

describe('applyServerValidationErrors', () => {
  it('returns false for non-ApiError values', () => {
    const form = renderForm()
    expect(applyServerValidationErrors(form.current, new Error('x'))).toBe(false)
    expect(applyServerValidationErrors(form.current, null)).toBe(false)
  })

  it('returns false for an ApiError whose code is not VALIDATION_ERROR', () => {
    const form = renderForm()
    const err = new ApiError({ status: 403, code: 'FORBIDDEN', message: 'no' })
    expect(applyServerValidationErrors(form.current, err)).toBe(false)
  })

  it('returns false when details are missing or not an object', () => {
    const form = renderForm()
    const err = new ApiError({ status: 422, code: 'VALIDATION_ERROR', message: 'm' })
    expect(applyServerValidationErrors(form.current, err)).toBe(false)
  })

  it('maps issues under details.issues onto matching fields', () => {
    const form = renderForm()
    const err = new ApiError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'invalid',
      details: {
        issues: [
          { path: ['email'], message: 'Email is required' },
          { path: ['password'], message: 'Too short' },
        ],
      },
    })
    expect(applyServerValidationErrors(form.current, err)).toBe(true)
    expect(form.current.getFieldState('email').error?.message).toBe('Email is required')
    expect(form.current.getFieldState('email').error?.type).toBe('server')
    expect(form.current.getFieldState('password').error?.message).toBe('Too short')
  })

  it('accepts a bare array of issues as details', () => {
    const form = renderForm()
    const err = new ApiError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'invalid',
      details: [{ path: ['email'], message: 'Bad email' }],
    })
    expect(applyServerValidationErrors(form.current, err)).toBe(true)
    expect(form.current.getFieldState('email').error?.message).toBe('Bad email')
  })

  it('joins nested path tuples with dots and skips empty paths', () => {
    const form = renderForm()
    const err = new ApiError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'invalid',
      details: {
        issues: [
          { path: [], message: 'no path — skipped' },
          { path: ['email'], message: 'kept' },
        ],
      },
    })
    expect(applyServerValidationErrors(form.current, err)).toBe(true)
    expect(form.current.getFieldState('email').error?.message).toBe('kept')
  })

  it('returns false when issues resolve to an empty list', () => {
    const form = renderForm()
    const err = new ApiError({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'invalid',
      details: { issues: [] },
    })
    expect(applyServerValidationErrors(form.current, err)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// lib/query/client.ts
// ---------------------------------------------------------------------------
const WAIT_OPTS = { timeout: 5000 }
const flushToast = () => new Promise<void>((resolve) => setTimeout(resolve, 25))

describe('createAppQueryClient', () => {
  beforeAll(async () => {
    await import('@app/ui/toast')
  })

  beforeEach(() => {
    toastError.mockReset()
  })

  it('applies the architecture default query/mutation options', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const defaults = qc.getDefaultOptions()
    expect(defaults.queries?.staleTime).toBe(30_000)
    expect(defaults.queries?.retry).toBe(1)
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false)
    expect(defaults.mutations?.retry).toBe(0)
  })

  it('toasts plain words + the requestId reference for an ApiError (never the code)', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const onError = qc.getQueryCache().config.onError!
    const err = new ApiError({
      status: 500,
      code: 'INTERNAL',
      message: 'boom',
      requestId: 'req-9',
    })
    onError(err, { meta: undefined } as never)
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenCalledWith('Something went wrong', {
          description: 'Try again in a moment.\nReference: req-9',
        }),
      WAIT_OPTS,
    )
  })

  it('explains a rejected request without leaking the server message', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const onError = qc.getQueryCache().config.onError!
    const err = new ApiError({ status: 400, code: 'BAD', message: 'nope' })
    onError(err, { meta: undefined } as never)
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenCalledWith('Something went wrong', {
          description: 'Check the details and try again.',
        }),
      WAIT_OPTS,
    )
  })

  it('uses the active locale’s wording once the bridge sets it', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const { setErrorCopy } = await import('@/lib/query/error-copy')
    setErrorCopy({
      title: 'Nimadir xato ketdi',
      body: 'Qayta urinib ko‘ring.',
      offline: 'Internet yo‘q.',
      forbidden: 'Ruxsat yo‘q.',
      notFound: 'Topilmadi.',
      invalid: 'Tekshiring.',
      reference: 'Murojaat raqami: {id}',
    })
    const qc = createAppQueryClient()
    qc.getQueryCache().config.onError!(
      new ApiError({ status: 404, code: 'NOT_FOUND', message: 'x', requestId: 'r1' }),
      { meta: undefined } as never,
    )
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenCalledWith('Nimadir xato ketdi', {
          description: 'Topilmadi.\nMurojaat raqami: r1',
        }),
      WAIT_OPTS,
    )
    // Restore the defaults for the tests below.
    setErrorCopy({
      title: 'Something went wrong',
      body: 'Try again in a moment.',
      offline: 'No internet connection. Check it and try again.',
      forbidden: 'You don’t have access to this.',
      notFound: 'This couldn’t be found. It may have been deleted.',
      invalid: 'Check the details and try again.',
      reference: 'Reference: {id}',
    })
  })

  it('suppresses the toast when query meta.silentError is set', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const onError = qc.getQueryCache().config.onError!
    const err = new ApiError({ status: 500, code: 'INTERNAL', message: 'boom' })
    onError(err, { meta: { silentError: true } } as never)
    await flushToast()
    expect(toastError).not.toHaveBeenCalled()
  })

  it('toasts a generic Error in plain words, and a lost connection as offline', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const onError = qc.getQueryCache().config.onError!
    onError(new Error('plain failure'), { meta: undefined } as never)
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenCalledWith('Something went wrong', {
          description: 'Try again in a moment.',
        }),
      WAIT_OPTS,
    )
    onError(new TypeError('Failed to fetch'), { meta: undefined } as never)
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenLastCalledWith('Something went wrong', {
          description: 'No internet connection. Check it and try again.',
        }),
      WAIT_OPTS,
    )
  })

  it('toasts a fallback for an unknown thrown value', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const onError = qc.getQueryCache().config.onError!
    onError('weird-string' as never, { meta: undefined } as never)
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenCalledWith('Something went wrong', {
          description: 'Try again in a moment.',
        }),
      WAIT_OPTS,
    )
  })

  it('mutation cache onError honours mutation meta.silentError', async () => {
    const { createAppQueryClient } = await import('@/lib/query/client')
    const qc = createAppQueryClient()
    const onError = qc.getMutationCache().config.onError!
    const err = new ApiError({ status: 500, code: 'INTERNAL', message: 'boom' })
    onError(err, undefined, undefined, { meta: { silentError: true } } as never)
    await flushToast()
    expect(toastError).not.toHaveBeenCalled()

    onError(err, undefined, undefined, { meta: undefined } as never)
    await vi.waitFor(
      () =>
        expect(toastError).toHaveBeenCalledWith('Something went wrong', {
          description: 'Try again in a moment.',
        }),
      WAIT_OPTS,
    )
  })
})
