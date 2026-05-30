/**
 * Auth-flow functions. These are the *only* call sites that talk to the
 * backend without an existing session token (login, register, password
 * reset), so they're not packaged as hooks — the NextAuth Credentials
 * provider invokes `login()` server-side from inside `authorize`.
 *
 * Everything goes through the same typed client as the rest of the app;
 * the middleware no-ops on auth attachment when there's no session yet.
 */
import type { LoginResponse } from '@app/types'
import { api, call } from '@/lib/api/client'

export async function login(email: string, password: string): Promise<LoginResponse> {
  return call(api.POST('/auth/login', { body: { email, password } }))
}

export async function register(input: {
  email: string
  password: string
  fullName: string
}): Promise<LoginResponse> {
  return call(api.POST('/auth/register', { body: input }))
}

export async function forgotPassword(email: string): Promise<{ status: 'queued' }> {
  return call(api.POST('/auth/password/forgot', { body: { email } }))
}

export async function resetPassword(input: {
  email: string
  token: string
  newPassword: string
}): Promise<{ status: 'ok' }> {
  return call(api.POST('/auth/password/reset', { body: input }))
}

export async function googleUrl(): Promise<{ authUrl: string; state: string }> {
  return call(api.GET('/auth/google/url', {}))
}
