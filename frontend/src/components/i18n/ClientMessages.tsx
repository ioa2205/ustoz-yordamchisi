import type { ReactNode } from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'

type Messages = Record<string, unknown>

export const SHELL_CLIENT_MESSAGES = [
  'common',
  'nav',
  'scribe',
  'app.common',
  'app.shell',
  'app.hub',
  'app.notifications',
  'app.account',
  'app.assistant',
  'app.states',
  'app.kit',
  'app.live.dock',
  'app.live.panel',
  'app.live.error',
] as const

export const SURFACE_BASE_MESSAGES = [
  'common',
  'app.common',
  'app.kit',
  'app.states',
  'app.assistant',
  'app.shell',
] as const

/**
 * Copies only `paths` (namespaces such as `app`, or nested keys such as
 * `app.states`) out of `messages`. Everything the client provider gets is
 * serialised into every page, so each route group and surface sends only
 * what its client components read.
 */
export function pickMessages(messages: Messages, paths: readonly string[]): Messages {
  const out: Messages = {}
  for (const path of paths) {
    const keys = path.split('.')
    let value: unknown = messages
    for (const key of keys) {
      value = value && typeof value === 'object' ? (value as Messages)[key] : undefined
    }
    if (value === undefined) continue
    let target = out
    for (const key of keys.slice(0, -1)) {
      const next = target[key]
      target = (next && typeof next === 'object' ? next : (target[key] = {})) as Messages
    }
    const last = keys[keys.length - 1]
    if (last) target[last] = value
  }
  return out
}

/**
 * The client messages for one route group or surface. A nested provider replaces
 * the outer one, so `only` must list every namespace the subtree's client code
 * uses, shared ones included. Leave it out to pass every namespace.
 */
export async function ClientMessages({
  only,
  children,
}: {
  only?: readonly string[] | undefined
  children: ReactNode
}) {
  const messages = (await getMessages()) as Messages
  return (
    <NextIntlClientProvider messages={only ? pickMessages(messages, only) : messages}>
      {children}
    </NextIntlClientProvider>
  )
}
