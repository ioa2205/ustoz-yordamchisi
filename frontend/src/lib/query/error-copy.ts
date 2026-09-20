import { isApiError } from '../api/error'

/**
 * What a teacher reads when a request fails. The query cache toasts every
 * unhandled failure, and that code runs outside React, so the wording is set
 * from the active locale by `ErrorCopyBridge`. Server messages and codes are
 * written for developers; they never reach the toast.
 */
export interface ErrorCopy {
  title: string
  body: string
  offline: string
  forbidden: string
  notFound: string
  invalid: string
  /** Contains `{id}`. */
  reference: string
}

const FALLBACK: ErrorCopy = {
  title: 'Something went wrong',
  body: 'Try again in a moment.',
  offline: 'No internet connection. Check it and try again.',
  forbidden: 'You don’t have access to this.',
  notFound: 'This couldn’t be found. It may have been deleted.',
  invalid: 'Check the details and try again.',
  reference: 'Reference: {id}',
}

let copy: ErrorCopy = FALLBACK

export function setErrorCopy(next: ErrorCopy): void {
  copy = next
}

const OFFLINE = /failed to fetch|networkerror|load failed|network request failed/i

export function describeError(error: unknown): { title: string; description: string } {
  if (isApiError(error)) {
    let body = copy.body
    if (error.status === 0 || error.code === 'NETWORK_ERROR') body = copy.offline
    else if (error.status === 403) body = copy.forbidden
    else if (error.status === 404) body = copy.notFound
    else if (error.status === 400 || error.status === 409 || error.status === 422) body = copy.invalid
    const description = error.requestId ? `${body}\n${copy.reference.replace('{id}', error.requestId)}` : body
    return { title: copy.title, description }
  }
  if (error instanceof Error && OFFLINE.test(error.message)) {
    return { title: copy.title, description: copy.offline }
  }
  return { title: copy.title, description: copy.body }
}
